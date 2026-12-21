import type { SharedRng } from "@/model/shared/random/rng"
import type { GameState } from "@/model/starreach/state/types"
import type { SiteRow } from "@/model/starreach/tables/types"

export type SiteRef = {
	id: string
}

export type PickParams = {
	state: GameState
	body: number
	rng: SharedRng
}

export type CountParams = {
	state: GameState
	site: string
}

export type DifficultyParams = {
	row: SiteRow
	rng: SharedRng
}

export type PlacedSite = {
	row: SiteRow
	body: number
}

export type SystemRef = {
	state: GameState
	system: number
}

export type NearbyParams = {
	state: GameState
	system: number
}

export type SurveyChanceParams = {
	// [JUSTIFICATION] Direct placement tests can query the base chance without a survey ship.
	ship?: number
	state: GameState
	empire: number
}

export type WeightParams = {
	state: GameState
	row: SiteRow
	body: number
}
