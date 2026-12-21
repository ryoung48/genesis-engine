import type { Colony } from "@/model/starreach/colonies/types"
import type { GameState } from "@/model/starreach/state/types"

export type CapBonusParams = {
	colony: Colony
	district: string
}

export type GrowthPointsParams = {
	state: GameState
	colony: Colony
}

export type AllowedParams = {
	zone: string
	building: string
}

export type UpgradeParams = {
	from: string
	to: string
}
