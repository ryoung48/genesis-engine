import type { GameState } from "@/model/starreach/state/types"
import type { ViewTarget } from "@/model/starreach/worker-protocol/types"

export type MapMode = "ownership" | "diplomacy" | "wars" | "federations" | "economy"

export type LegendEntry = {
	key: string
	label: string
	// [JUSTIFICATION] -1 for entries colored from a palette token; an empire index for entries drawn in that empire's color.
	empire: number
}

export type MapView = {
	mode: MapMode
	categories: Int32Array
	legend: LegendEntry[]
	empireColored: boolean
}

export type ViewRef = {
	state: GameState
	view: ViewTarget
}

export type ViewParams = ViewRef & {
	mode: MapMode
}

export type Badges = {
	data: Float32Array
}

export type EmpireTable = {
	state: GameState
	viewer: number
}

export type RelationParams = EmpireTable & {
	other: number
}

export type OwnerTableParams = {
	systemOwner: Int32Array
	table: (owner: number) => number
}

export type BinParams = {
	values: number[]
	owned: boolean[]
}

export type ResourceQuery = {data:Float32Array;base:number;index:number}
