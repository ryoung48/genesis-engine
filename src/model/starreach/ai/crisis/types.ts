import type { Raid } from "@/model/starreach/actors/types"
import type { GameState } from "@/model/starreach/state/types"

export type EmpireRef = {
	state: GameState
	empire: number
}

export type DeclareParams = {
	state: GameState
	empire: number
	threat: number
	goal: "end-threat-ae" | "ae-total-war"
}

export type RaidRef = {
	state: GameState
	raid: Raid
}
