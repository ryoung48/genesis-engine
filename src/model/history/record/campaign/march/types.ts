import type { CampaignGeometry } from "@/model/history/record/campaign/types"
import type { Crossing } from "@/model/history/record/types"
import type { Vec3 } from "@/model/shared/math/vec3/types"

export type Medium = "land" | "sea" | "any"

export interface Knot {
	cell: number
	// Days after departure the traveller stands on this cell.
	day: number
	afloat: boolean
}

export interface March {
	knots: Knot[]
	days: number
}

export interface TraceParams {
	geometry: CampaignGeometry
	from: number
	to: number
	medium: Medium
}

export interface MarchParams {
	geometry: CampaignGeometry
	// Provinces it leaves and reaches.
	from: number
	to: number
	// Whether it starts aboard its ships off `from`.
	aboard: boolean
	// The ports the simulation sent it through; null when it took none.
	crossing: Crossing | null
	// Whether it stops off the coast of `to` instead of going ashore.
	offshore: boolean
	techLevel: number
}

export interface VoyageParams {
	geometry: CampaignGeometry
	// Water cells it sails between.
	from: number
	to: number
	techLevel: number
}

export interface TimedParams {
	geometry: CampaignGeometry
	cells: number[]
	techLevel: number
}

export interface LocateParams {
	geometry: CampaignGeometry
	march: March
	day: number
}

export interface Located {
	position: Vec3
	afloat: boolean
}

export interface CellParams {
	geometry: CampaignGeometry
	province: number
}

export interface BackParams {
	site: number
	capital: number
	geometry: CampaignGeometry
	// Whether to step off the site even when no neighbour lies nearer the capital.
	leave: boolean
	// Provinces it may step to.
	open: (province: number) => boolean
}
