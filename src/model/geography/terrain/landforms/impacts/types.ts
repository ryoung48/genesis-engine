import type { StampedCrater } from "@/model/geography/terrain/craters/types"
import type { SphereMesh } from "@/model/mesh/types"

export interface LandformImpactsParams {
	mesh: SphereMesh
	seed: number
	planetRadiusKm: number
	isLand: Uint8Array
	rock: Uint8Array
	glaciated: Uint8Array
	rainfallAnnual: Float32Array
	stampedCraters: StampedCrater[]
}
