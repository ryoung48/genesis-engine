import type {
	Track,
	TrackFrame,
} from "@/model/geography/squishy-lid/tracks/types"
import type { SphereMesh } from "@/model/mesh/types"

export interface TrenchShape {
	halfKm: number
	sharp: number
	deepKm: number
	quietKm: number
	activeKm: number
	activeFrom: readonly [number, number]
	endKm: number
	streakLongKm: number
	streakWideKm: number
	streak: number
}

export interface TrenchLine extends TrackFrame {
	track: Track
	lane: number
}

export interface TrenchParams {
	mesh: SphereMesh
	seed: number
	margins: TrenchLine[]
	shape: TrenchShape
}
