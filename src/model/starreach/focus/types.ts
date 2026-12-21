import type { EmpireContext } from "@/model/starreach/conditions/types"
import type { GameState } from "@/model/starreach/state/types"
import type { FocusCardRow, FocusCategoryId, FocusRewardRow } from "@/model/starreach/tables/types"

export type EmpireFocus = {
	category: FocusCategoryId
	progress: Record<FocusCategoryId, number>
	done: string[]
	claimed: string[]
}

export type FocusRef = {
	state: GameState
	empire: number
}

export type RewardRef = {
	state: GameState
	empire: number
	reward: FocusRewardRow
}

export type CompleteParams = {
	state: GameState
	empire: number
	context: EmpireContext
}

export type UnlockParams = {
	focus: EmpireFocus
	card: FocusCardRow
}
