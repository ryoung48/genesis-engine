import type { Colony } from "@/model/starreach/colonies/types"
import type { Subject } from "@/model/starreach/diplomacy/subjects/types"
import type { GameState } from "@/model/starreach/state/types"
import type { HoldingRow } from "@/model/starreach/tables/types"

export type HoldingRef = {
	id: string
}

export type RecordParams = {
	state: GameState
	record: Subject
}

export type SlotParams = RecordParams & {
	colony: number
}

export type RowParams = SlotParams & {
	row: HoldingRow
}

export type BuildParams = {
	state: GameState
	overlord: number
	subject: number
	colony: number
	holding: string
}

export type RowOnlyParams = {
	row: HoldingRow
}

export type RecordOnlyParams = {
	record: Subject
}

export type YieldParams = RecordParams & {
	spare: Map<number, number>
}

export type ColonyRef = {
	state: GameState
	colony: number
}

export type SlotsParams = RecordParams & {
	row: HoldingRow
}

export type PlaceParams = {
	state: GameState
	record: Subject
	row: HoldingRow
	colony: Colony
}
