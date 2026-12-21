import type { GameState } from "@/model/starreach/state/types"
import type { CreatureStageRow, MutationRow, SpecimenRarity } from "@/model/starreach/tables/types"

export type EmpireRef = {
	state: GameState
	empire: number
}

export type StageRef = EmpireRef & {
	stage: CreatureStageRow
}

export type DesignParams = StageRef & {
	rarity: SpecimenRarity
	picks: MutationRow[]
}

export type CostParams = {
	stage: CreatureStageRow
	picks: MutationRow[]
}

export type ScoreParams = {
	stage: CreatureStageRow
	mutation: MutationRow
}

export type SlotParams = {
	slots: number
}

export type PartParams = {
	mutation: MutationRow
	stage: CreatureStageRow
}

export type Parts = {
	weapons: string[]
	craft: string[]
	utilities: string[]
}

export type Totals = Record<string, number>
