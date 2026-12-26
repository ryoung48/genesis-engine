import type { EpisodicVent } from "@/model/geography/episodic-lid/vents/types"
import type { LandShape } from "@/model/geography/lid/swells/types"
import type { ArmedBody } from "@/model/geography/ridge-only/arms/types"
import type { SeaLine } from "@/model/geography/sluggish-lid/lines/types"
import type { SphereMesh } from "@/model/mesh/types"

export interface RidgeOnlyGroundParams extends LandShape {
	mesh: SphereMesh
	seed: number
	roughness: number
	maxElevKm: number
}

export interface RidgeOnlyGround {
	bodies: ArmedBody[]
	owner: Int16Array
	inlandKm: Float32Array
	heightKm: Float32Array
	liftKm: Float32Array
	foldShare: Float32Array
	riseKm: Float32Array
	trailKm: Float32Array
	ridges: SeaLine[]
	seams: SeaLine[]
	vents: EpisodicVent[]
}

export interface PlanLinesParams {
	mesh: SphereMesh
	seed: number
	inlandKm: Float32Array
	bodies: ArmedBody[]
	landCoverage: number
}
