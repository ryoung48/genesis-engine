import type { SharedRng } from "@/model/shared/random/rng"
import type {
	ShapeSpacing,
	SystemPositions,
} from "@/model/starreach/generation/placement/types"

export interface HomesConfig {
	count: number
	spacing: ShapeSpacing
}

export interface HomesParams {
	config: HomesConfig
	positions: SystemPositions
	rng: SharedRng
}

export interface PickHomesParams {
	order: readonly number[]
	positions: SystemPositions
	count: number
	minSqDist: number
}
