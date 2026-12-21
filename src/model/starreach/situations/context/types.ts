import type { EmpireContext } from "@/model/starreach/conditions/types"
import type { Situation } from "@/model/starreach/situations/types"
import type { GameState } from "@/model/starreach/state/types"
import type { SituationScope } from "@/model/starreach/tables/types"

export type ContextQuery = {
	state: GameState
	situation: Situation
	scope: SituationScope
	empire: EmpireContext
	stage: string
}
