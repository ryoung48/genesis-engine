import type { Vent } from "@/model/geography/deformable-lid/vents/types"
import type { Margin } from "@/model/geography/episodic-lid/margins/types"
import type {
	Track,
	TrackFrame,
} from "@/model/geography/squishy-lid/tracks/types"
import type { SphereMesh } from "@/model/mesh/types"

export interface Swell extends TrackFrame {
	track: Track
	lane: number
}

export interface PlanSpreadingParams {
	mesh: SphereMesh
	seed: number
	inlandKm: Float32Array
	margins: Margin[]
}

export interface PlaceSwellVentsParams extends PlanSpreadingParams {
	swell: Swell | null
}

export interface SwellBandParams {
	mesh: SphereMesh
	seed: number
	swell: Swell
}

export interface Patches {
	vents: Vent[]
	bare: Vent[]
}
