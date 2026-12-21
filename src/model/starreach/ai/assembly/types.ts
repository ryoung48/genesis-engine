import type { Colony } from "@/model/starreach/colonies/types"
import type { GameState } from "@/model/starreach/state/types"

export type EmpireParams = {
	state: GameState
	empire: number
}

export type ColonyParams = EmpireParams & {
	colony: Colony
	building: string
}
