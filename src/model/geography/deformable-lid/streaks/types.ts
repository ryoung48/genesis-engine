import type { FlowPaths } from "@/model/geography/deformable-lid/flow/types"
import type { SphereMesh } from "@/model/mesh/types"

export interface StreaksParams {
	mesh: SphereMesh
	seed: number
	paths: FlowPaths
}

export interface DrawnParams {
	km: number
	smearKm: number
	octaves: number
}
