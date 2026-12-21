import type { GameState } from "@/model/starreach/state/types"
import type { War, WarSide } from "@/model/starreach/war/types"

export type ExhaustionRef = {
	state: GameState
	war: War
	empire: number
}

export type SideExhaustionRef = {
	state: GameState
	war: War
	side: WarSide
}

export type ExhaustionParts = {
	units: number
	occupation: number
}

export type MonthRef = {
	state: GameState
	war: War
}

export type ShipLostRef = ExhaustionRef & {
	navalSize: number
}
