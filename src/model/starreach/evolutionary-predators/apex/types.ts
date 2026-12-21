import type { GameState } from "@/model/starreach/state/types"

export type ApexRecord = {
	empire: number
	leader: number
	defeated: string[]
}

export type EmpireRef = {
	state: GameState
	empire: number
}

export type DefeatParams = EmpireRef & {
	species: number
}

export type FailedParams = {
	state: GameState
	proposer: number
	opposed: number[]
}
