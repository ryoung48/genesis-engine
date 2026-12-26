import type { BeltField } from "@/model/geography/deformable-lid/belts/types"
import type {
	Corona,
	RingField,
} from "@/model/geography/deformable-lid/coronae/types"
import type { SphereMesh } from "@/model/mesh/types"

export interface FlowParams {
	mesh: SphereMesh
	seed: number
	belts: BeltField
	rings: RingField
	coronae: Corona[]
}

export interface TracePathsParams {
	mesh: SphereMesh
	heading: Float32Array
	reachKm: number
}

export interface FlowPaths {
	steps: number
	stepKm: number
	cells: Int32Array
}

export interface SmearParams {
	paths: FlowPaths
	values: Float32Array
	km: number
}
