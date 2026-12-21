import type { GameState } from "@/model/starreach/state/types"

export type TradeLocation = "docked" | "friendly" | "neutral" | "hostile"

export type SplitParams = {
	conversions: Record<string, number>
	produced: number
}

export type ColonySystemsParams = {
	state: GameState
	empire: number
}

export type LocationParams = {
	state: GameState
	empire: number
	system: number
	colonySystems: ReadonlySet<number>
}

export type LogisticParams = {
	state: GameState
	empire: number
}
