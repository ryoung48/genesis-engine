import type { CrisisRecord } from "@/model/starreach/actors/types"
import type { GameState } from "@/model/starreach/state/types"

export type StateRef = {
	state: GameState
}

export type RecordRef = {
	state: GameState
	record: CrisisRecord
}

export type PlaceParams = {
	state: GameState
	record: CrisisRecord
	system: number
}

export type RoamerParams = {
	state: GameState
	record: CrisisRecord
	index: number
	system: number
}

export type BombardedParams = {
	state: GameState
	colony: number
	bomber: number
}
