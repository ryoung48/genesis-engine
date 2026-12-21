import type { GameState } from "@/model/starreach/state/types"

export type FlagLedger = Record<string, number>

export type EmpireRef = {
	state: GameState
	empire: number
}

export type FlagRef = EmpireRef & {
	flag: string
}

export type FlagAmountRef = FlagRef & {
	amount: number
}
