import type { GrowListParams, GrowRowsParams, GrowSquareParams, MatrixArray } from "@/model/shared/matrix/types"

function grownLike<T extends MatrixArray>(values: T, length: number): T {
	return new (values.constructor as new (length: number) => T)(length)
}

function growSquare<T extends MatrixArray>({ values, size, fill }: GrowSquareParams<T>): T {
	const next = size + 1
	const grown = grownLike(values, next * next)
	if (fill !== 0) grown.fill(fill)
	for (let row = 0; row < size; row++) {
		for (let column = 0; column < size; column++) grown[row * next + column] = values[row * size + column]!
	}
	return grown
}

function growSquareList<T>({ values, size, create }: GrowListParams<T>): T[] {
	const next = size + 1
	const grown = Array.from({ length: next * next }, create)
	for (let row = 0; row < size; row++) {
		for (let column = 0; column < size; column++) grown[row * next + column] = values[row * size + column]!
	}
	return grown
}

function growRows<T extends MatrixArray>({ values, width }: GrowRowsParams<T>): T {
	const grown = grownLike(values, values.length + width)
	grown.set(values)
	return grown
}

export const MATRIX = { growSquare, growSquareList, growRows }
