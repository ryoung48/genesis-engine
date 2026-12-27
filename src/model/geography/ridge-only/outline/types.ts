import type { Arm, ArmedBody } from "@/model/geography/ridge-only/arms/types"
import type { SeaLine } from "@/model/geography/sluggish-lid/lines/types"
import type { TrackFrame } from "@/model/geography/squishy-lid/tracks/types"
import type { SphereMesh } from "@/model/mesh/types"
import type { Vec3 } from "@/model/shared/math/vec3/types"

export interface FramedArm extends Arm, TrackFrame {
	body: number
}

export interface FrameArmsParams {
	mesh: SphereMesh
	bodies: ArmedBody[]
}

export interface DrawOutlineParams {
	mesh: SphereMesh
	seed: number
	bodies: ArmedBody[]
	arms: FramedArm[]
	landCoverage: number
}

export interface Outline {
	inlandKm: Float32Array
	owner: Int16Array
	armOf: Int16Array
}

export interface Sliver {
	at: Vec3
	along: Vec3
	lengthKm: number
	halfKm: number
}

export interface PlanSliversParams {
	mesh: SphereMesh
	seed: number
	bodies: ArmedBody[]
	outline: Outline
	ridges: SeaLine[]
	heading: Float32Array
}

export interface SliverFieldParams {
	mesh: SphereMesh
	slivers: Sliver[]
	broken: Float32Array
}
