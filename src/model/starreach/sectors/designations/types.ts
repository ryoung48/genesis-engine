import type { Colony, DistrictType } from "@/model/starreach/colonies/types"
import type { ColonyContext } from "@/model/starreach/conditions/types"
import type { CountTerm, DesignationRow } from "@/model/starreach/tables/types"
import type { GameState } from "@/model/starreach/state/types"

export type PickParams = {
	state: GameState
	colony: Colony
}

export type WeightRef = {
	colony: Colony
	free: Record<DistrictType, number>
	row: DesignationRow
	context: ColonyContext
}

export type CountRef = {
	colony: Colony
	free: Record<DistrictType, number>
	term: CountTerm
}
