import type { ColonyRecord, Sector } from "@/model/starreach/sectors/types"
import type { GameState } from "@/model/starreach/state/types"

export type EmptyParams = {
	systemCount: number
}

export type EmpireRef = {
	state: GameState
	empire: number
}

export type SystemRef = {
	state: GameState
	system: number
}

export type ColonyRef = {
	state: GameState
	colony: number
}

export type SectorRef = {
	state: GameState
	id: number
}

export type RecordResult = ColonyRecord | undefined

export type SectorResult = Sector | undefined
