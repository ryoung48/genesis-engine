import type { SharedRng } from "@/model/shared/random/rng"
import type { FlowDirection } from "@/ui/conscripts/glyph/types"
import type { BrushPen } from "@/ui/conscripts/pen/types"

export type RuneBranch = "up" | "down" | "chevron" | "cross" | "left"

export type RuneSeparator = "dots" | "cross" | "none"

export interface RunicHand {
	width: number
	slope: number
	twinStaves: number
	direction: FlowDirection
	separator: RuneSeparator
	branchWeights: number[]
	pen: BrushPen
}

export interface RunicParams {
	rng: SharedRng
	hand: RunicHand
}
