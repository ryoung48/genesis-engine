import type { PopGroup } from "@/model/starreach/colonies/types"
import type { GameState } from "@/model/starreach/state/types"

export type EmpireRef = {
	state: GameState
	empire: number
}

export type AttractionParams = EmpireRef & {
	happiness: number
}

export type EthicPops = {
	byEthic: Record<string, number>
	total: number
}

export type SplitParams = {
	group: PopGroup
	weights: Record<string, number>
}

export type DriftColonyParams = EmpireRef & {
	colony: number
}

export type PendingMove = {
	speciesId: number
	stratum: PopGroup["stratum"]
	ethic: string
	amount: number
}

export type ApplyMovesParams = {
	colony: number
	state: GameState
	moves: PendingMove[]
}


export type OpposesParams = {
	left: string
	right: string
}
