import type { GameState } from "@/model/starreach/state/types"

export type PoorTargetsParams = {
	state: GameState
	empire: number
}

export type PoorTargets = {
	border: boolean
	owned: boolean
}

export type PoorTargetsEntry = {
	day: number
	found: PoorTargets
}
