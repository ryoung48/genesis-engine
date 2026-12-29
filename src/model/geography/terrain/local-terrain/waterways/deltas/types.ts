import type { GroundCells } from "@/model/geography/terrain/local-terrain/ground/types"
import type { LocalTerrainWorld } from "@/model/geography/terrain/local-terrain/types"
import type {
	CourseContext,
	RiverCourse,
	RiverLine,
} from "@/model/geography/terrain/local-terrain/waterways/types"
import type { Vec3 } from "@/model/shared/math/vec3/types"

export interface ArmsParams {
	lines: RiverLine[]
	world: LocalTerrainWorld
	cells: GroundCells
}

export interface DeltaArm extends RiverLine {
	main: RiverLine
}

export interface ArmParams {
	context: CourseContext
	main: RiverCourse
	// Which arm of its delta, counted from 0
	arm: number
	// Rivers and arms it must not run into
	others: RiverCourse[]
}

export interface ArmByParams extends ArmParams {
	wider: number
}

export interface ArmPath {
	xyz: Float64Array
	flow: number
	bedKm: Float32Array
}

export interface MeetsParams {
	xyz: Float64Array
	other: RiverCourse
	// The first point that counts, and how near is too near, in globe radii
	from: number
	reach: number
}

export interface TowardParams {
	from: Vec3
	to: Vec3
	angle: number
	far: number
}
