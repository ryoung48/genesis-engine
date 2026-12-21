export type MatrixArray = Uint8Array | Int16Array | Int32Array | Float32Array | Float64Array

export type GrowSquareParams<T extends MatrixArray> = {
	values: T
	size: number
	fill: number
}

export type GrowListParams<T> = {
	values: T[]
	size: number
	create: () => T
}

export type GrowRowsParams<T extends MatrixArray> = {
	values: T
	width: number
}
