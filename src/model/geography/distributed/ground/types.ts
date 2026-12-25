import type { Body } from "@/model/geography/distributed/bodies/types"
import type { FramedRange } from "@/model/geography/distributed/highlands/types"
import type { ArcPiece } from "@/model/geography/distributed/isles/types"
import type { PlateNet } from "@/model/geography/distributed/net/types"
import type { EpisodicVent } from "@/model/geography/episodic-lid/vents/types"
import type { LandShape } from "@/model/geography/lid/swells/types"
import type {
	Track,
	TrackFrame,
} from "@/model/geography/squishy-lid/tracks/types"
import type { SphereMesh } from "@/model/mesh/types"

export interface DistributedGroundParams extends LandShape {
	mesh: SphereMesh
	seed: number
	roughness: number
	maxElevKm: number
}

export interface PlateLine extends TrackFrame {
	track: Track
}

export interface DistributedGround {
	net: PlateNet
	bodies: Body[]
	pieces: ArcPiece[]
	ranges: FramedRange[]
	inlandKm: Float32Array
	heightKm: Float32Array
	liftKm: Float32Array
	trenchKm: Float32Array
	arcKm: Float32Array
	swellKm: Float32Array
	stretched: Uint8Array
	owner: Int16Array
	quiet: PlateLine[]
	buried: PlateLine[]
	rangeOf: Int16Array
	vents: EpisodicVent[]
}

export interface PuddlesParams {
	mesh: SphereMesh
	heightKm: Float32Array
}
