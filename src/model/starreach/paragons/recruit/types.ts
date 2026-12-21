import type { GameState } from "@/model/starreach/state/types"
import type { LegendTier } from "@/model/starreach/paragons/types"
import type { LeaderClassId } from "@/model/starreach/tables/types"

export type Preset = {
	id: string
	name: string
	class: LeaderClassId
	level: number
	ethic: string
	age: number
	traits: string[]
	immortal: boolean
	tier: LegendTier
	pendingNegative: number
}

export type HireParams = { state: GameState; empire: number; preset: Preset }
