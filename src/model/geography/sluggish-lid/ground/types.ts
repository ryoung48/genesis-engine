import type { EpisodicVent } from "@/model/geography/episodic-lid/vents/types"
import type { LandShape } from "@/model/geography/lid/swells/types"
import type { FramedBelt } from "@/model/geography/sluggish-lid/highlands/types"
import type { SeaLines } from "@/model/geography/sluggish-lid/lines/types"
import type { SphereMesh } from "@/model/mesh/types"

export interface SluggishGroundParams extends LandShape {
	mesh: SphereMesh
	seed: number
	roughness: number
	maxElevKm: number
}

export interface SluggishGround {
	inlandKm: Float32Array
	heightKm: Float32Array
	liftKm: Float32Array
	isleKm: Float32Array
	riseKm: Float32Array
	trenchKm: Float32Array
	arcKm: Float32Array
	beltOf: Int16Array
	belts: FramedBelt[]
	lines: SeaLines
	vents: EpisodicVent[]
}

export interface PuddlesParams {
	mesh: SphereMesh
	heightKm: Float32Array
}
