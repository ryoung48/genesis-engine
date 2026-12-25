import type { FramedRange } from "@/model/geography/distributed/highlands/types"
import type { Continent } from "@/model/geography/early-plates/continents/types"
import type { ChainPiece } from "@/model/geography/early-plates/isles/types"
import type { Ridge } from "@/model/geography/early-plates/spreading/types"
import type { EpisodicVent } from "@/model/geography/episodic-lid/vents/types"
import type { LandShape } from "@/model/geography/lid/swells/types"
import type {
	Track,
	TrackFrame,
} from "@/model/geography/squishy-lid/tracks/types"
import type { SphereMesh } from "@/model/mesh/types"

export interface EarlyGroundParams extends LandShape {
	mesh: SphereMesh
	seed: number
	roughness: number
	maxElevKm: number
}

export interface EdgeLine extends TrackFrame {
	track: Track
}

export interface EarlyGround {
	continents: Continent[]
	pieces: ChainPiece[]
	ridges: Ridge[]
	collisions: EdgeLine[]
	edges: EdgeLine[]
	ranges: FramedRange[]
	inlandKm: Float32Array
	heightKm: Float32Array
	liftKm: Float32Array
	trenchKm: Float32Array
	arcKm: Float32Array
	bandKm: Float32Array
	swellKm: Float32Array
	stretched: Uint8Array
	rangeOf: Int16Array
	owner: Int16Array
	vents: EpisodicVent[]
}

export interface PlanCollisionsParams {
	mesh: SphereMesh
	seed: number
	inlandKm: Float32Array
}
