import type { Arc } from "@/model/geography/distributed/net/types"
import type { LandShape } from "@/model/geography/lid/swells/types"
import type { Walker } from "@/model/geography/lid/walks/types"
import type { Track } from "@/model/geography/squishy-lid/tracks/types"
import type { Vec3 } from "@/model/shared/math/vec3/types"

export interface Strand {
	strip: boolean
	track: Track
	halfKm: number[]
}

export interface Range extends Strand {
	coastal: boolean
	topKm: number[]
}

export interface Front {
	arc: Arc
	side: number
}

export interface Land {
	weight: number
	sizeKm: number
	front: Front
	hand: number
	spine: Track
	lobe: Track
	spur: Track
	strands: Strand[]
	spots: BodySpot[]
}

export interface Body extends Land {
	gulf: Strand
	ranges: Range[]
}

export interface FoldParams {
	rng: () => number
	land: Land
}

export interface BodySpot {
	at: Vec3
	halfKm: number
}

export interface ValuesParams {
	values: readonly number[]
	at: number
}

export interface OffsetParams {
	track: Track
	km: number
	offKm: number
}

export interface BesideParams {
	track: Track
	span: readonly [number, number]
	offsKm: number[]
	swayKm: number
	rng: () => number
}

export interface RayParams {
	track: Track
	km: number
	angle: number
	lengthKm: number
	bend: number
}

export interface SpineParams {
	rng: () => number
	front: Front
	middleKm: number
	way: number
	sizeKm: number
	weight: number
}

export interface PartParams {
	track: Track
	from: number
}

export interface StripsParams {
	rng: () => number
	spine: Track
	hand: number
	sizeKm: number
}

export interface TurnParams {
	from: Walker
	to: Walker
}

export interface CurledParams {
	spine: Track
	hand: number
	fromKm: number
	lengthKm: number
	lead: number
	bend: number
}

export interface AlongParams {
	span: readonly [number, number]
	offAt: (at: number) => number
}

export interface BrokenParams {
	rng: () => number
	track: Track
	halfKm: number[]
	sizeKm: number
}

type Spotted = Pick<Land, "spots">

export interface GapParams {
	body: Spotted
	bodies: Spotted[]
}

export interface CoveredParams {
	body: Spotted
	spots: Vec3[]
}

export interface SizeSpread {
	most: number
	sizeSpan: number
	sizeJitter: number
}

export interface WeighParams {
	seed: number
	shape: LandShape
	spread: SizeSpread
}

export interface PlanBodiesParams {
	seed: number
	shape: LandShape
	arcs: Arc[]
}

export interface BodyWeights {
	weights: number[]
	total: number
}
