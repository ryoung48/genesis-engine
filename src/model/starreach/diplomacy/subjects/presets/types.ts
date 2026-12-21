import type { GameState } from "@/model/starreach/state/types"

export type PresetRef = {
	preset: string
}

export type PairRef = {
	state: GameState
	overlord: number
	subject: number
}

export type EligibleRef = PairRef & {
	preset: string
}
