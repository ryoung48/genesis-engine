import type { Federation } from "@/model/starreach/diplomacy/federations/types"
import type { GameState } from "@/model/starreach/state/types"

export type EmpireParams = {
	state: GameState
	empire: number
}

export type PartnerParams = {
	state: GameState
	empire: number
	partner: number
}

export type TypeParams = {
	state: GameState
	empire: number
	type: string
}

export type MemberParams = {
	state: GameState
	empire: number
	federation: Federation
}
