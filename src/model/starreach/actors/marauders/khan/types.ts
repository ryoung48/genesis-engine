import type { CrisisRecord } from "@/model/starreach/actors/types"
import type { GameState } from "@/model/starreach/state/types"
import type { ShipCountRow } from "@/model/starreach/tables/types"

export type StateRef = {
	state: GameState
}

export type RecordRef = {
	state: GameState
	record: CrisisRecord
}

export type ClanParams = {
	state: GameState
	clan: number
}

export type CountParams = {
	state: GameState
	count: number
}

export type FleetParams = {
	state: GameState
	counts: ShipCountRow[]
}
