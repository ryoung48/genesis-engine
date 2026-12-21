import type { SharedRng } from "@/model/shared/random/rng"
import type { HyperlaneGraph } from "@/model/starreach/generation/hyperlanes/types"
import type { SystemPositions } from "@/model/starreach/generation/placement/types"

export type FixedSystem = {
	system: number
	template: string
}

export type AppendParams = {
	positions: SystemPositions
	graph: HyperlaneGraph
	rng: SharedRng
}

export type AppendResult = {
	positions: SystemPositions
	graph: HyperlaneGraph
	fixed: FixedSystem[]
}
