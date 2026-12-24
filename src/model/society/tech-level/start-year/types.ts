import type { SharedFloatArray } from "@/model/shared/parallel/types"
import type {
	ProvinceGraph,
	WayOfLifeAtParams,
} from "@/model/society/farming/types"
import type { WayOfLifeReader } from "@/model/society/farming/way-of-life/types"

export interface FarmingAgeParams extends TimelineAtParams {
	read: WayOfLifeReader
}

export interface TimelineParams {
	farming: WayOfLifeAtParams["farming"]
	areaKm2: SharedFloatArray
	graph: ProvinceGraph
	leaderLevel: number
}

export interface TimelineAtParams extends TimelineParams {
	year: number
}

export interface StartYearParams extends TimelineParams {
	horizonYear: number
}

export interface FirstYearParams {
	measure: (year: number) => number
	target: number
	from: number
	to: number
	stride: number
}

export interface TargetYearParams {
	farming: TimelineParams["farming"]
	areaKm2: TimelineParams["areaKm2"]
	graph: TimelineParams["graph"]
	horizonYear: number
	target: number
}

export interface SolveStartYearParams extends StartYearParams {
	// Farming-age solves by clamped leading TL, valid for this timeline only.
	solved: Map<number, number>
}

export interface TargetYearsParams extends Omit<TargetYearParams, "target"> {
	targets: number[]
}

export interface SolveAgrarianYearsParams
	extends Omit<TargetYearsParams, "targets"> {
	levels: number[]
}

export interface AgrarianYearsKernelParams extends SolveAgrarianYearsParams {
	start: number
	end: number
	years: Int32Array
}

export type FarmsParams = Pick<
	StartYearParams,
	"farming" | "graph" | "horizonYear"
>
