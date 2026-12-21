import type { Colony } from "@/model/starreach/colonies/types"
import type { SpeciesRights } from "@/model/starreach/pops/types"
import type { GameState } from "@/model/starreach/state/types"

export type LivingRightsParams = {
	state: GameState
	rights: SpeciesRights
}

export type LivingPermitParams = LivingRightsParams & {
	id: string
}

export type HedonistGrowthParams = {
	state: GameState
	colony: Colony
	species: number
}
