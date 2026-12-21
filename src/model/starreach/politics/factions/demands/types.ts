import type { EmpireContext } from "@/model/starreach/conditions/types"
import type { GameState } from "@/model/starreach/state/types"
import type { FactionRow } from "@/model/starreach/tables/types"

export type ApprovalParams = {
	state: GameState
	empire: number
	row: FactionRow
	context: EmpireContext
	suppressed: boolean
}

export type HappinessBandParams = {
	approval: number
}
