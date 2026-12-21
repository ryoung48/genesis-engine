import type { Fleet } from "@/model/starreach/fleets/types"
import type { Leader } from "@/model/starreach/leaders/types"
import type { GameState } from "@/model/starreach/state/types"

export type OutlinerGroupId = "colonies" | "fleets" | "starbases" | "leaders" | "ships" | "activity"

export type OutlinerRow = {
	id: string
	label: string
	section: string
	detail: string
	mark: string
	system: number
	x: number
	y: number
}

export type OutlinerGroup = {
	id: OutlinerGroupId
	label: string
	total: number
	rows: OutlinerRow[]
}

export type Outliner = {
	empire: number
	day: number
	groups: OutlinerGroup[]
}

export type OutlinerParams = {
	state: GameState
	empire: number
}

export type PlaceParams = {
	state: GameState
	system: number
}

export type RowSeed = Omit<OutlinerRow, "x" | "y"> & {
	system: number
}

export type RowParams = {
	state: GameState
	seed: RowSeed
}

export type FleetMarkParams = {
	fleet: Fleet
}

export type ShipTaskParams = {
	state: GameState
	fleet: Fleet
}

export type AssignmentParams = {
	leader: Leader
}

export type GroupParams = {
	id: OutlinerGroupId
	label: string
	rows: OutlinerRow[]
}
