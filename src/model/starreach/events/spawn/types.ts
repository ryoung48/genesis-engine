import type { SharedRng } from "@/model/shared/random/rng"
import type { GameState } from "@/model/starreach/state/types"
import type { EventChainKind, SiteRow } from "@/model/starreach/tables/types"

export type BodyRollParams = {
	// [JUSTIFICATION] Placed jobs and batch survey callbacks have no ship.
	ship?: number
	state: GameState
	empire: number
	system: number
	body: number
	rng: SharedRng
}

export type RolledParams = {
	state: GameState
	body: number
}

export type NewChainParams = {
	state: GameState
	kind: EventChainKind
	empire: number
	other: number
	system: number
	body: number
	rng: SharedRng
}

export type PairParams = {
	state: GameState
	a: number
	b: number
}

export type MeetingPlaceParams = {
	state: GameState
	empire: number
	other: number
}

export type PityParams = {
	state: GameState
	empire: number
}

export type ChanceParams = {
	// [JUSTIFICATION] Batch survey callbacks have no ship.
	ship?: number
	state: GameState
	empire: number
	system: number
}

export type OpenSiteParams = BodyRollParams & {
	row: SiteRow
}

export type CreateSiteParams = BodyRollParams & {
	site: string
}

export type PlaceSitesParams = {
	state: GameState
	empire: number
	system: number
	rng: SharedRng
}
