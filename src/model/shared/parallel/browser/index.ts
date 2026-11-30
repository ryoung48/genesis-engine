import type {
	BrowserPool,
	BrowserWorkerFactory,
} from "@/model/shared/parallel/browser/types"

// The three temperature solves use the generation worker and at most two helpers.
const MAX_BROWSER_WORKERS = 2

function create(factory: BrowserWorkerFactory | null): BrowserPool {
	const workers: Worker[] = []
	const pending: (() => void)[] = []
	let loaded = false
	let disposed = false
	function dispose(): void {
		if (disposed) return
		disposed = true
		loaded = false
		for (const worker of workers) worker.terminate()
		for (const resolve of pending) resolve()
	}
	const supported =
		factory !== null &&
		typeof window === "undefined" &&
		typeof Worker !== "undefined" &&
		typeof SharedArrayBuffer !== "undefined" &&
		globalThis.crossOriginIsolated === true
	const size = supported
		? Math.min(
				MAX_BROWSER_WORKERS,
				Math.max(0, navigator.hardwareConcurrency - 1),
			)
		: 0
	const readiness: Promise<void>[] = []
	try {
		for (let i = 0; i < size; i++) {
			const worker = factory!()
			workers.push(worker)
			readiness.push(
				new Promise<void>((resolve, reject) => {
					pending.push(resolve)
					worker.onmessage = (event) => {
						if (event.data?.type === "ready") resolve()
					}
					worker.onerror = (event) =>
						reject(new Error(event.message || "Parallel worker failed"))
					worker.onmessageerror = () =>
						reject(new Error("Parallel worker readiness could not be read"))
					worker.postMessage({ type: "warmup" })
				}),
			)
		}
	} catch (error) {
		dispose()
		throw error
	}
	const ready = Promise.all(readiness).then(
		() => {
			loaded = !disposed && workers.length > 0
		},
		(error): never => {
			dispose()
			throw error
		},
	)
	void Promise.allSettled([ready])
	return { workers, ready, available: () => loaded, dispose }
}

export const BROWSER_PARALLEL = { create }
