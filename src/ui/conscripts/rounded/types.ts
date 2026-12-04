import type { SharedRng } from "@/model/shared/random/rng"
import type { BrushPen } from "@/ui/conscripts/pen/types"

export type RoundedExtra = "inner" | "innerBar" | "twin" | "tailDown" | "tailUp"

export interface RoundedHand {
	radius: number
	squash: number
	topTick: boolean
	wordGap: number
	extraWeights: number[]
	pen: BrushPen
}

export interface RoundedParams {
	rng: SharedRng
	hand: RoundedHand
}
