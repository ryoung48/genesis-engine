import type {
	BodySpot,
	Strand,
} from "@/model/geography/distributed/bodies/types"
import type { LandShape } from "@/model/geography/lid/swells/types"
import type { Walker } from "@/model/geography/lid/walks/types"
import type { Track } from "@/model/geography/squishy-lid/tracks/types"
import type { Vec3 } from "@/model/shared/math/vec3/types"

export type Role = "shield" | "belt" | "headed" | "joined"

export interface LandForm {
	strands: Strand[]
	belts: Track[]
	capes: Vec3[]
}

export interface Land extends LandForm {
	role: Role
	weight: number
	sizeKm: number
	spots: BodySpot[]
}

export interface DrawParams {
	rng: () => number
	start: Walker
	sizeKm: number
}

export interface ArmParams {
	rng: () => number
	root: Walker
	turnDeg: readonly [number, number]
	lengthKm: number
	bend: number
}

export interface DrawLandParams extends DrawParams {
	role: Role
	seas: boolean
}

export interface PlanLandsParams {
	seed: number
	shape: LandShape
}

export interface RolesParams {
	rng: () => number
	count: number
	seas: boolean
}

export interface VariedParams {
	rng: () => number
	shares: readonly number[]
	vary: readonly [number, number]
	km: number
}
