import type { SharedRng } from "@/model/shared/random/rng"
import type { GameState } from "@/model/starreach/state/types"

export type AssignParams = {
	state: GameState
	empire: number
	body: number
	rng: SharedRng
}

export type OnceParams = {
	state: GameState
	id: string
}
