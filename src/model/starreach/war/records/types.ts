import type { War, WarSide } from "@/model/starreach/war/types"
import type { GameState } from "@/model/starreach/state/types"

export type EmpireRef = {
	state: GameState
	empire: number
}

export type PairRef = {
	state: GameState
	a: number
	b: number
}

export type WarRef = {
	state: GameState
	war: War
}

export type SideRef = WarRef & {
	side: WarSide
}

export type EmpireWarRef = WarRef & {
	empire: number
}

export type TruceRef = PairRef & {
	until: number
}

export type EnrollRef = WarRef & {
	empire: number
	side: WarSide
}

export type FindRef = {
	state: GameState
	id: number
}

export type OpposedRef = {
	war: War
	empire: number
}
