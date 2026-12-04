import { afterEach, expect, it, vi } from "vitest"
import { PARALLEL } from "@/model/shared/parallel"
import { BROWSER_PARALLEL } from "@/model/shared/parallel/browser"

afterEach(() => vi.unstubAllGlobals())

function workers(): Worker[] {
	const result: Worker[] = []
	vi.stubGlobal("window", undefined)
	vi.stubGlobal("crossOriginIsolated", true)
	vi.stubGlobal("navigator", { hardwareConcurrency: 8 })
	vi.stubGlobal(
		"Worker",
		vi.fn(function () {
			const worker = {
				postMessage: vi.fn(),
				terminate: vi.fn(),
				onmessage: null,
				onerror: null,
				onmessageerror: null,
			} as unknown as Worker
			result.push(worker)
			return worker
		}),
	)
	return result
}

it("waits for all helpers and terminates them once", async () => {
	const created = workers()
	const pool = BROWSER_PARALLEL.create(() => new Worker("test"))
	expect(created).toHaveLength(4)
	expect(pool.available()).toBe(false)
	for (const worker of created)
		worker.onmessage!.call(worker, { data: { type: "ready" } } as MessageEvent)
	await pool.ready
	expect(pool.available()).toBe(true)
	pool.dispose()
	pool.dispose()
	expect(pool.available()).toBe(false)
	for (const worker of created)
		expect(worker.terminate).toHaveBeenCalledTimes(1)
})

it("reserves a core on machines below the helper cap", async () => {
	const created = workers()
	vi.stubGlobal("navigator", { hardwareConcurrency: 2 })
	const pool = BROWSER_PARALLEL.create(() => new Worker("test"))
	expect(created).toHaveLength(1)
	created[0].onmessage!.call(created[0], {
		data: { type: "ready" },
	} as MessageEvent)
	await pool.ready
	expect(pool.available()).toBe(true)
	pool.dispose()
})

it("settles cancellation while helpers are still loading", async () => {
	const created = workers()
	const pool = BROWSER_PARALLEL.create(() => new Worker("test"))
	pool.dispose()
	await pool.ready
	expect(pool.available()).toBe(false)
	for (const worker of created)
		expect(worker.terminate).toHaveBeenCalledTimes(1)
})

it("disposes the pool when one helper cannot load", async () => {
	const created = workers()
	const pool = BROWSER_PARALLEL.create(() => new Worker("test"))
	created[0].onerror!.call(created[0], { message: "failed" } as ErrorEvent)
	await expect(pool.ready).rejects.toThrow("failed")
	expect(pool.available()).toBe(false)
	for (const worker of created)
		expect(worker.terminate).toHaveBeenCalledTimes(1)
})

it("keeps main-thread and nonisolated callers serial", async () => {
	const created = workers()
	vi.stubGlobal("window", {})
	const main = BROWSER_PARALLEL.create(() => new Worker("test"))
	await main.ready
	expect(main.available()).toBe(false)
	vi.stubGlobal("window", undefined)
	vi.stubGlobal("crossOriginIsolated", false)
	const nonisolated = BROWSER_PARALLEL.create(() => new Worker("test"))
	await nonisolated.ready
	expect(nonisolated.available()).toBe(false)
	expect(created).toHaveLength(0)
})

it("runs and joins background work without SharedArrayBuffer", () => {
	vi.stubGlobal("SharedArrayBuffer", undefined)
	const run = vi.fn(({ value }: { value: number }) => value * 2)
	const job = PARALLEL.spawn({ task: "tidal", payload: { value: 21 }, run })
	expect(run).toHaveBeenCalledOnce()
	expect(PARALLEL.join(job)).toBe(42)
})
