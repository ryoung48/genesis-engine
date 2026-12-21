import type { GameState } from "@/model/starreach/state/types"

export type SystemBodiesParams = {
	state: GameState
	system: number
}

export type BodyDraft = {
	system: number
	parent: number
	classId: string
	size: number
	orbit: number
	angle: number
	districtSlots: number
	generatorCap: number
	miningCap: number
	farmingCap: number
}

export type ExtendBodiesParams = {
	state: GameState
	count: number
}

export type AddBodyParams = {
	state: GameState
	draft: BodyDraft
}

export type RemoveBodyParams = {
	state: GameState
	body: number
}

export type BodyRef = {
	state: GameState
	body: number
}

export type MoveBodyParams = {
	state: GameState
	body: number
	system: number
} // M37
