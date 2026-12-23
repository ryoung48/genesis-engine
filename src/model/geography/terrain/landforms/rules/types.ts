import type {
	LandformContext,
	LandformVent,
} from "@/model/geography/terrain/landforms/types"

export interface LandformRegionParams {
	context: LandformContext
	r: number
}

export interface LandformRegionScoreParams {
	context: LandformContext
	fn: (r: number) => number
}

export interface LandformVentScoreParams {
	context: LandformContext
	fn: (vent: LandformVent) => number
}

export interface LandformQuantileParams {
	values: number[]
	q: number
}
