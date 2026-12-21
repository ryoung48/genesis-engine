import type { GameState } from "@/model/starreach/state/types"
import type { Starbase } from "@/model/starreach/starbases/types"

export type RankParams = {
	rank: number
}

export type IdParams = {
	id: string
}

export type BaseRef = {
	starbase: Starbase
}

export type EmpireRefParams = {
	state: GameState
	empire: number
}
