import type { Margin } from "@/model/geography/episodic-lid/margins/types"
import type { Swell } from "@/model/geography/episodic-lid/spreading/types"
import type { EpisodicVent } from "@/model/geography/episodic-lid/vents/types"
import type { LandShape } from "@/model/geography/lid/swells/types"
import type { Fold } from "@/model/geography/squishy-lid/folds/types"
import type { SphereMesh } from "@/model/mesh/types"

export interface EpisodicGroundParams extends LandShape {
	mesh: SphereMesh
	seed: number
	roughness: number
	maxElevKm: number
}

export interface EpisodicGround {
	inlandKm: Float32Array
	heightKm: Float32Array
	liftKm: Float32Array
	marginOf: Int8Array
	trenchKm: Float32Array
	swellKm: Float32Array
	foldOf: Int16Array
	grain: Float32Array
	folds: Fold[]
	sutures: number
	margins: Margin[]
	swell: Swell | null
	vents: EpisodicVent[]
}

export interface BasinParams {
	mesh: SphereMesh
	seed: number
	inlandKm: Float32Array
	margins: Margin[]
	swell: Swell | null
	swellKm: Float32Array
	seaGrain: Float32Array
}

export interface NearFrontParams {
	region: number
	margins: Margin[]
}
