import type { GameState } from "@/model/starreach/state/types"

export type FreePactKind = "commercial" | "research" | "waystation"

export type PairRef = {
	state: GameState
	a: number
	b: number
	kind: FreePactKind
}

export type PartnersRef = {
	state: GameState
	empire: number
	kind: "commercial" | "research"
}

export type SharingRef = {
	state: GameState
	empire: number
	partner: number
}
