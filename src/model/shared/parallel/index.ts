import { BROWSER_PARALLEL } from "@/model/shared/parallel/browser"
import type {
	BrowserPool,
	BrowserWorkerFactory,
} from "@/model/shared/parallel/browser/types"
import { PARALLEL_CODEC } from "@/model/shared/parallel/codec"
import type { GrowableSharedBufferConstructor } from "@/model/shared/parallel/codec/types"
import type {
	BackgroundJob,
	MapCellsParams,
	PoolWorker,
	SharedArray,
	SpawnParams,
} from "@/model/shared/parallel/types"

// Below this many cells a chunked run costs more in hand-off than it saves.
const MIN_PARALLEL_CELLS = 50_000

const MAX_WORKERS = 7

// Generation output a background stage may write back; reserved address space only.
const MAX_BACKGROUND_OUTPUT_BYTES = 1024 * 1024 * 1024
const MAX_BACKGROUND_WAIT_MS = 120_000

let pool: PoolWorker[] | null = null
let browser: BrowserPool | null = null
let browserFactory: BrowserWorkerFactory | null = null
const occupied = new Set<number>()

// Warm kernels finish well below this at the supported generation sizes.
const MAX_KERNEL_WAIT_MS = 30_000

// Browser callers await readiness before entering synchronous kernel batches.
function startPool(): PoolWorker[] {
	if (typeof SharedArrayBuffer === "undefined") return []
	const threads =
		typeof process !== "undefined" && process.versions?.node
			? process.getBuiltinModule?.("node:worker_threads")
			: undefined
	const os =
		typeof process !== "undefined"
			? process.getBuiltinModule?.("node:os")
			: undefined
	if (!threads || !os) {
		browser = BROWSER_PARALLEL.create(browserFactory)
		return browser.workers
	}
	if (!threads.isMainThread || process.env.GENESIS_WORKERS === "0") return []
	const size = Math.min(
		MAX_WORKERS,
		Number(process.env.GENESIS_WORKERS ?? os.availableParallelism() - 1),
	)
	const workers: PoolWorker[] = []
	for (let i = 0; i < size; i++) {
		const worker = new threads.Worker(
			new URL("./worker/node-entry.mjs", import.meta.url),
		)
		worker.unref()
		workers.push(worker)
	}
	return workers
}

// Copies an array into memory the pool workers can see; a no-op without a pool.
function shared<T extends SharedArray>(source: T): T {
	pool ??= startPool()
	if (
		pool.length === 0 ||
		(browser && !browser.available()) ||
		source.buffer instanceof SharedArrayBuffer
	)
		return source
	const copy = new (source.constructor as new (buffer: SharedArrayBuffer) => T)(
		new SharedArrayBuffer(source.byteLength),
	)
	copy.set(source)
	return copy
}

// Runs a kernel over every cell index, split across the pool. The kernel must
// compute each cell from read-only inputs so the split cannot change results.
function mapCells<Payload>(params: MapCellsParams<Payload>): void {
	if (params.count < MIN_PARALLEL_CELLS)
		params.kernel({ ...params.payload, start: 0, end: params.count })
	else mapItems(params)
}

// Same split for a handful of heavy independent items, such as months.
function mapItems<Payload>({
	task,
	kernel,
	count,
	payload,
}: MapCellsParams<Payload>): void {
	pool ??= startPool()
	if (pool.length === 0 || (browser && !browser.available()) || count < 2) {
		kernel({ ...payload, start: 0, end: count })
		return
	}
	const lanes = pool.flatMap((_, lane) => (occupied.has(lane) ? [] : [lane]))
	const chunks = Math.min(count, lanes.length + 1)
	const control = new Int32Array(new SharedArrayBuffer(12))
	const helpers = chunks - 1
	for (let i = 0; i < helpers; i++)
		pool[lanes[i]].postMessage({
			task,
			payload,
			start: Math.floor(((i + 1) * count) / chunks),
			end: Math.floor(((i + 2) * count) / chunks),
			control,
		})
	kernel({ ...payload, start: 0, end: Math.floor(count / chunks) })
	let finished = Atomics.load(control, 0)
	const deadline = performance.now() + MAX_KERNEL_WAIT_MS
	while (finished < helpers) {
		const remaining = deadline - performance.now()
		if (remaining <= 0)
			throw new Error(
				`Parallel task "${task}" timed out (${Atomics.load(control, 2)}/${helpers} helpers started, ${finished} finished)`,
			)
		Atomics.wait(control, 0, finished, remaining)
		finished = Atomics.load(control, 0)
	}
	if (Atomics.load(control, 1) > 0)
		throw new Error(`Parallel task "${task}" failed in a worker`)
}

function sharedFields<T extends object>(fields: T): T {
	return Object.fromEntries(
		Object.entries(fields).map(([key, value]) => [
			key,
			ArrayBuffer.isView(value) ? shared(value as SharedArray) : value,
		]),
	) as T
}

// Starts independent work on an otherwise idle helper and returns at once;
// without a free helper it runs immediately. The helper cannot message this
// thread while it computes, so the result comes back through shared memory.
function spawn<Payload extends object, Result>({
	task,
	run,
	payload,
}: SpawnParams<Payload, Result>): BackgroundJob<Result> {
	pool ??= startPool()
	const lane = pool.findLastIndex((_, index) => !occupied.has(index))
	const control = new Int32Array(new SharedArrayBuffer(12))
	if (lane < 0 || (browser && !browser.available()))
		return {
			control,
			output: new SharedArrayBuffer(0),
			lane: -1,
			inline: { result: run(payload) },
		}
	const output = new (
		SharedArrayBuffer as unknown as GrowableSharedBufferConstructor
	)(0, {
		maxByteLength: MAX_BACKGROUND_OUTPUT_BYTES,
	})
	occupied.add(lane)
	pool[lane].postMessage({
		task,
		payload: { ...payload, output },
		start: 0,
		end: 1,
		control,
	})
	return { control, output, lane, inline: null }
}

function join<Result>(job: BackgroundJob<Result>): Result {
	if (job.inline) return job.inline.result
	const deadline = performance.now() + MAX_BACKGROUND_WAIT_MS
	let finished = Atomics.load(job.control, 0)
	while (finished < 1) {
		const remaining = deadline - performance.now()
		if (remaining <= 0) throw new Error("Background stage timed out")
		Atomics.wait(job.control, 0, finished, remaining)
		finished = Atomics.load(job.control, 0)
	}
	occupied.delete(job.lane)
	if (Atomics.load(job.control, 1) > 0)
		throw new Error("Background stage failed in a worker")
	return PARALLEL_CODEC.read(job.output) as Result
}

// Returns results to ordinary memory so later stages can transfer or clone them.
function local<T extends SharedArray>(source: T): T {
	if (
		typeof SharedArrayBuffer === "undefined" ||
		!(source.buffer instanceof SharedArrayBuffer)
	)
		return source
	const copy = new (source.constructor as new (length: number) => T)(
		source.length,
	)
	copy.set(source)
	return copy
}

// Starts the workers ahead of first use so they load while earlier stages run.
function warm(): void {
	pool ??= startPool()
}

async function ready(): Promise<void> {
	pool ??= startPool()
	await browser?.ready
}

function dispose(): void {
	occupied.clear()
	if (!browser) return
	browser.dispose()
	browser = null
	pool = null
}

function configureBrowser(factory: BrowserWorkerFactory): void {
	dispose()
	browserFactory = factory
}

export const PARALLEL = {
	mapCells,
	mapItems,
	spawn,
	join,
	shared,
	sharedFields,
	local,
	warm,
	ready,
	dispose,
	configureBrowser,
}
