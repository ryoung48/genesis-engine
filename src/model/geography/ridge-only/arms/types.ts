import type { BodySpot } from "@/model/geography/distributed/bodies/types"
import type { LandShape } from "@/model/geography/lid/swells/types"
import type { Track } from "@/model/geography/squishy-lid/tracks/types"
import type { Vec3 } from "@/model/shared/math/vec3/types"

export interface Arm {
	track: Track
	halfKm: number[]
}

export interface ArmedBody {
	sizeKm: number
	weight: number
	core: Vec3
	arms: Arm[]
	spots: BodySpot[]
}

export interface ArmShape {
	length: number
	half: readonly number[]
}

export interface DrawArmsParams {
	rng: () => number
	sizeKm: number
	weight: number
	count: number
	sea: boolean
}

export interface TurnsParams {
	rng: () => number
	count: number
	sea: boolean
}

export interface CountArmsParams {
	rng: () => number
	sizeKm: number
}

export interface PlanArmsParams {
	seed: number
	shape: LandShape
}
