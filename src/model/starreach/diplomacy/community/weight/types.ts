import type { GameState } from "@/model/starreach/state/types"

export type WeightRef = {
	state: GameState
	empire: number
}

export type WeightBreakdown = {
	economy: number
	tech: number
	fleet: number
	pops: number
	total: number
}

export type PowerWeightRef = WeightRef & {
	power: "economy" | "tech" | "fleet" | "diplomatic-weight"
}
