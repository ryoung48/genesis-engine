import type {
	BodySpot,
	Range,
	Strand,
} from "@/model/geography/distributed/bodies/types"
import type { LandShape } from "@/model/geography/lid/swells/types"
import type { Track } from "@/model/geography/squishy-lid/tracks/types"

export type Role = "main" | "backarc" | "rifted"
export type Spot = readonly [number, number]

export interface Front {
	chain: Track
	fromKm: number
	lengthKm: number
	flipped: boolean
	seas: boolean
}

export interface Continent {
	role: Role
	weight: number
	sizeKm: number
	front: Front | null
	strands: Strand[]
	cuts: Strand[]
	inlets: Strand[]
	spots: BodySpot[]
	ranges: Range[]
	collision: Track | null
	stripKm: Spot | null
	rift: Track | null
}

export type Sized = Pick<Continent, "weight" | "sizeKm">

export interface Land extends Sized {
	role: Role
}

export interface GroupLandsParams {
	rng: () => number
	weights: number[]
	scarceKm2: number
}

export interface MarginDraft {
	chain: Track | null
	continents: Continent[]
}

export interface DrawMarginParams {
	rng: () => number
	lands: Land[]
	gapKm: number
	docked: boolean
	seas: boolean
	flipped: boolean
	mirrored: boolean
}

export interface MissParams {
	draft: MarginDraft
	placed: Layout
	wantedKm: number
}

export interface Layout {
	continents: Continent[]
	chains: Track[]
}

export interface PlanContinentsParams {
	seed: number
	shape: LandShape
}

export interface ShyParams {
	gap: number
	wantedKm: number
}

export interface FreeKmParams {
	rift: Track
	fromKm: number
	placed: Layout
}
