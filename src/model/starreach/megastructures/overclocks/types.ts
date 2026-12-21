import type { MegaSite } from "@/model/starreach/megastructures/types"
import type { GameState } from "@/model/starreach/state/types"

export type StageModesParams = {
	stage: string
}

export type SiteModeParams = {
	state: GameState
	site: MegaSite
}
