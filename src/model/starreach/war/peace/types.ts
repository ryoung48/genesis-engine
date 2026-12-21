import type { GameState } from "@/model/starreach/state/types"
import type { PeaceHow, PeaceTerms, War, WarRejection, WarSide } from "@/model/starreach/war/types"

export type SettleRef = {
	state: GameState
	war: War
	winner: WarSide | null
	how: PeaceHow
}

export type OfferRef = {
	state: GameState
	war: War
	empire: number
	terms: PeaceTerms
}

export type StepRef = {
	state: GameState
}

export type AcceptRef = {
	state: GameState
	war: War
	side: WarSide
	terms: "status-quo" | "demand"
}

export type PeaceVerdict = { accepted: true; winner: WarSide | null } | { accepted: false; reason: WarRejection }
