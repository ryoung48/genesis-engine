import type { MegaSite } from "@/model/starreach/megastructures/types"
import type { GameState } from "@/model/starreach/state/types"

export type CrucibleSiteRef = {
	state: GameState
	site: MegaSite
}

export type CrucibleEmpireRef = {
	state: GameState
	empire: number
}
