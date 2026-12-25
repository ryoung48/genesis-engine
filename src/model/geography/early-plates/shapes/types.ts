import type { Strand } from "@/model/geography/distributed/bodies/types"
import type {
	Front,
	Spot,
} from "@/model/geography/early-plates/continents/types"
import type { Track } from "@/model/geography/squishy-lid/tracks/types"

export interface DrawParams {
	rng: () => number
	weight: number
	sizeKm: number
	seas: boolean
}

export interface DrawFrontedParams extends DrawParams {
	front: Front
}

export interface DrawMainParams extends DrawFrontedParams {
	docked: boolean
}

export interface PlaceParams {
	front: Front
	at: number
	depthKm: number
}

export interface ThroughParams {
	front: Front
	sizeKm: number
	at: readonly Spot[]
}

export interface RayParams {
	rng: () => number
	track: Track
	sizeKm: number
	shape: {
		at: Spot
		deg: Spot
		length: Spot
		bendDeg: Spot
		half: readonly number[]
	}
}

export interface InletsParams {
	rng: () => number
	strands: Strand[]
	sizeKm: number
}
