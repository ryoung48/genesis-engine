import type { Federation } from "@/model/starreach/diplomacy/federations/types"
import type { GameState } from "@/model/starreach/state/types"

export type CohesionRef = {
	state: GameState
	federation: Federation
}

export type AddCohesionRef = {
	federation: Federation
	amount: number
}

export type EthicsCount = {
	unique: number
	opposed: number
}
