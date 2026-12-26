import type { Range } from "@/model/geography/distributed/bodies/types"
import type { FramedStrand } from "@/model/geography/distributed/outline/types"
import type { SphereMesh } from "@/model/mesh/types"

export interface FramedRange extends FramedStrand {
	coastal: boolean
	strand: Range
}

export interface FrameRangesParams {
	mesh: SphereMesh
	ranges: Range[]
}

export interface RaiseRangesParams {
	mesh: SphereMesh
	ranges: FramedRange[]
	inlandKm: Float32Array
	thin: Float32Array
	wide: Float32Array
	patch: Float32Array
}

export interface Highlands {
	liftKm: Float32Array
	rangeOf: Int16Array
}
