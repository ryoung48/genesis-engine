export type SharedFloatArray = Float32Array | Float64Array

export type SharedArray =
	| Float32Array
	| Float64Array
	| Int32Array
	| Uint8Array
	| Int8Array

export interface CellRange {
	start: number
	end: number
}

export type CellKernel<Payload> = (params: CellRange & Payload) => void

export interface MapCellsParams<Payload> {
	// Name the kernel is registered under in the worker's kernel table.
	task: string
	kernel: CellKernel<Payload>
	count: number
	payload: Payload
}

export interface WorkerJob {
	task: string
	payload: unknown
	start: number
	end: number
	// [0] finished chunks, [1] failed chunks, [2] started chunks.
	control: Int32Array
}

export type BrowserWorkerMessage = WorkerJob | { type: "warmup" }

export interface PoolWorker {
	postMessage: (job: WorkerJob) => void
}

export interface SpawnParams<Payload, Result> {
	task: string
	run: (payload: Payload) => Result
	payload: Payload
}

export interface BackgroundOutput {
	output: SharedArrayBuffer
}

export type BackgroundJob<Result> =
	| { kind: "inline"; result: Result }
	| {
			kind: "worker"
			control: Int32Array
			output: SharedArrayBuffer
			lane: number
	  }
