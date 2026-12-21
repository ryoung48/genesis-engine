import type { GameState } from "@/model/starreach/state/types"

export type BattleKind = "space" | "ground" | "bombard"

export type BattleParams = {
	state: GameState
	surveyed: Uint8Array
}

export type BattleMarks = {
	data: Int32Array
}
