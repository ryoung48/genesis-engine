import type { ResearchArea } from "@/model/starreach/modifiers/types"
import type { GameState } from "@/model/starreach/state/types"

export type ResearchFocus = "economy" | "expansion" | "military"

export type EmpireParams = {
	state: GameState
	empire: number
}

export type PickParams = EmpireParams & {
	area: ResearchArea
}

export type BiasedParams = EmpireParams & {
	id: string
}
