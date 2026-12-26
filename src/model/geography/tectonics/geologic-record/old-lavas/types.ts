import type { CrustRaster } from "@/model/geography/tectonics/crust/types"
import type { SimSpace } from "@/model/geography/tectonics/sim-mesh/types"

export interface OldFloodBasalts {
	age: Float32Array
	worn: Float32Array
	cells: number
	provinces: number
}

export interface OldFloodParams {
	space: SimSpace
	crust: CrustRaster
	isLand: (cell: number) => boolean
	toSea: Float64Array
	seed: number
	count: readonly [number, number]
}
