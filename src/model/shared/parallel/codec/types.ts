export type TypedArrayName =
	| "Float32Array"
	| "Float64Array"
	| "Int8Array"
	| "Int16Array"
	| "Int32Array"
	| "Uint8Array"
	| "Uint8ClampedArray"
	| "Uint16Array"
	| "Uint32Array"

export type Described =
	| string
	| boolean
	| null
	| number
	| { t: "num"; v: string }
	| { t: "undef" }
	| { t: "ta"; k: TypedArrayName; o: number; n: number }
	| { t: "arr"; v: Described[] }
	| { t: "obj"; v: Record<string, Described> }
	| { t: "map"; v: [Described, Described][] }
	| { t: "set"; v: Described[] }

export interface Blob {
	array: ArrayBufferView
	offset: number
}

export interface DescribeState {
	blobs: Blob[]
	end: number
}

export interface DescribeParams {
	value: unknown
	state: DescribeState
}

export interface WriteParams {
	output: SharedArrayBuffer
	value: unknown
}

export interface RestoreParams {
	described: Described
	view: Uint8Array
}

export interface GrowableSharedBuffer extends SharedArrayBuffer {
	grow: (length: number) => void
}

export type GrowableSharedBufferConstructor = new (
	length: number,
	options: { maxByteLength: number },
) => GrowableSharedBuffer
