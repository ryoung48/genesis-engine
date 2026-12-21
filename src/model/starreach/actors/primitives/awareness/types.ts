import type { Primitive } from "@/model/starreach/actors/types"
import type { GameState } from "@/model/starreach/state/types"

export type AwarenessLevel = "unaware" | "low" | "partial" | "high" | "full"

export type GainParams = {
	state: GameState
	native: Primitive
	amount: number
}

export type LevelParams = {
	awareness: number
}

export type EraParams = {
	native: Primitive
}

export type SourceParams = {
	id: string
}
