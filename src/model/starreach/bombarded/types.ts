import type { Bombarded } from "@/model/starreach/armies/bombardment/types"
import type { GameState } from "@/model/starreach/state/types"

export type BombardedRun = {
	state: GameState
	hits: readonly Bombarded[]
}
