import type { SharedRng } from "@/model/shared/random/rng"
import type { GameState } from "@/model/starreach/state/types"

export type AccordTargetRef = {
	state: GameState
	empire: number
}

export type AccordParams = AccordTargetRef & {
	name: string
	rng: SharedRng
}
