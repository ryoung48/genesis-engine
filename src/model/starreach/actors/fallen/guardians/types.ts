import type { GameState } from "@/model/starreach/state/types"

export type GuardianRef = {
	state: GameState
}

export type GuardianPick = "one" | "all" | "none"
