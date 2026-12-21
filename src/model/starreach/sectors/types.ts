import type { ActiveModifier, PendingConversion } from "@/model/starreach/sectors/decisions/types"
import type { GameState } from "@/model/starreach/state/types"

export type Sector = {
	id: number
	empire: number
	core: boolean
	capital: number
	systems: number[]
}

export type ColonyRecord = {
	designation: string
	chosen: string
	modifiers: ActiveModifier[]
	conversions: PendingConversion[]
}

export type SectorsState = {
	nextId: number
	list: Sector[]
	systemSector: Int32Array
	colonies: ColonyRecord[]
}

export type EmpireRef = {
	state: GameState
	empire: number
}

export type SystemParams = {
	state: GameState
	system: number
}

export type ReuseParams = {
	state: GameState
	empire: number
	previous: readonly Sector[]
	capital: number
	core: boolean
}

export type AssignSystemsParams = {
	state: GameState
	empire: number
	sectors: Sector[]
}
