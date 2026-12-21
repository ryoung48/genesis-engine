import type { EmpireContext } from "@/model/starreach/conditions/types"
import type { GameState } from "@/model/starreach/state/types"
import type { PolicyGroup } from "@/model/starreach/tables/types"

export type EmpireParams = {
	state: GameState
	empire: number
}

export type GroupParams = EmpireParams & {
	context: EmpireContext
	group: PolicyGroup
}
