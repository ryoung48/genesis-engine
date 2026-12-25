import type { FramedRange } from "@/model/geography/distributed/highlands/types"
import type { SphereMesh } from "@/model/mesh/types"

export interface RaiseEarlyRangesParams {
	mesh: SphereMesh
	ranges: FramedRange[]
	inlandKm: Float32Array
	thin: Float32Array
	wide: Float32Array
	patch: Float32Array
}
