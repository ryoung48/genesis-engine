import type { SharedRng } from "@/model/shared/random/rng"
import type { Candidate } from "@/model/starreach/leaders/types"
import type { GameState } from "@/model/starreach/state/types"
import type { LeaderClassId } from "@/model/starreach/tables/types"

export type DrawParams = {
	state: GameState
	empire: number
	class: LeaderClassId
	rng: SharedRng
}

export type DrawAgedParams = DrawParams & {
	minAge: number
	maxAge: number
}

export type NameParams = {
	rng: SharedRng
}

export type EthicParams = {
	state: GameState
	empire: number
	rng: SharedRng
}

export type FillParams = {
	state: GameState
	empire: number
	rng: SharedRng
}

export type RefreshParams = FillParams

export type EnlistParams = {
	state: GameState
	empire: number
	candidate: Candidate
	isHeir: boolean
}

export type BellParams = {
	rng: SharedRng
	min: number
	max: number
}
