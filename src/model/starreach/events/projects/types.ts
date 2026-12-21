import type { Chain } from "@/model/starreach/events/types"
import type { GameState } from "@/model/starreach/state/types"
import type { ProjectDepartment } from "@/model/starreach/tables/types"

export type ChainRef = {
	state: GameState
	chain: Chain
}

export type SpeedParams = { state: GameState; empire: number; department: ProjectDepartment } // M32

export type CostRateParams = SpeedParams & { cost: number } // M32

export type StartStoryParams = {
	state: GameState
	empire: number
	id: string
	clues: number
	system: number // M29b
	body: number
}
