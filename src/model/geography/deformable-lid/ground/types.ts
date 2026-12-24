import type { BeltField } from "@/model/geography/deformable-lid/belts/types"
import type { RingField } from "@/model/geography/deformable-lid/coronae/types"
import type { FlowPaths } from "@/model/geography/deformable-lid/flow/types"
import type { Vent } from "@/model/geography/deformable-lid/vents/types"
import type { LandShape } from "@/model/geography/lid/swells/types"
import type { SphereMesh } from "@/model/mesh/types"

export interface DeformableGroundParams extends LandShape {
	mesh: SphereMesh
	seed: number
	roughness: number
	maxElevKm: number
}

export interface DeformableGround {
	inlandKm: Float32Array
	heightKm: Float32Array
	crest: Float32Array
	heading: Float32Array
	rings: RingField
	vents: Vent[]
}

export interface GuidesParams {
	mesh: SphereMesh
	seed: number
	shape: LandShape
}

export interface Guides {
	field: BeltField
	spine: Float32Array
}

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

export interface Streaks {
	thin: Float32Array
	wide: Float32Array
	tongue: Float32Array
	crest: Float32Array
	deep: Float32Array
}

export interface RingKmParams {
	rings: RingField
	thin: number
	r: number
	floorKm: number
}
