import type { Fold } from "@/model/geography/squishy-lid/folds/types"
import type { SphereMesh } from "@/model/mesh/types"

export interface GrowOffshootsParams {
	mesh: SphereMesh
	seed: number
	inlandKm: Float32Array
	folds: Fold[]
}
