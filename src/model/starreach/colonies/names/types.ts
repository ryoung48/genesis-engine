import type { DistrictType } from "@/model/starreach/colonies/types"
import type { GameState } from "@/model/starreach/state/types"

export type DistrictNameParams = {
	state: GameState
	colony: number
	district: DistrictType
}
