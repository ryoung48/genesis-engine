import type { MegaSite } from "@/model/starreach/megastructures/types"
import type { GameState } from "@/model/starreach/state/types"
import type { MegastructureStage } from "@/model/starreach/tables/types"

export type SystemEmpireParams = {
	state: GameState
	system: number
	empire: number
}

export type SystemParams = {
	state: GameState
	system: number
}

export type GrowParams = {
	state: GameState
	site: MegaSite
	stage: MegastructureStage
}
