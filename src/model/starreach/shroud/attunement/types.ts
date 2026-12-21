import type { GameState } from "@/model/starreach/state/types"

export type Position = {
	x: number
	y: number
}

export type EmpireRef = {
	state: GameState
	empire: number
}

export type PatronRef = EmpireRef & {
	patron: string
}

export type DeltaParams = PatronRef & {
	amount: number
}
