import type { GameState } from "@/model/starreach/state/types"

export type Priority = "none" | "friend" | "rival" | "neutral"

export type PairRef = {
	state: GameState
	holder: number
	target: number
}

export type PriorityRef = PairRef & {
	priority: Priority
}

export type ChancesRef = PairRef & {
	opinion: number
}

export type Chances = {
	rival: number
	friend: number
}

export type RollRef = {
	state: GameState
	chance: number
}

export type AlliedRef = {
	state: GameState
	a: number
	b: number
}

export type PeacefulRef = {
	state: GameState
	holder: number
}
