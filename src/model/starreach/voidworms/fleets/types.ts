import type { Fleet } from "@/model/starreach/fleets/types"
import type { GameState } from "@/model/starreach/state/types"
import type { VoidwormShip } from "@/model/starreach/voidworms/types"

export type StateRef = {
	state: GameState
}

export type SpawnParams = {
	state: GameState
	system: number
	stage: number
	count: number
	age: number
}

export type SpawnNestParams = {
	state: GameState
	system: number
}

export type SystemRef = {
	state: GameState
	system: number
}

export type FleetRef = {
	state: GameState
	fleet: Fleet
}

export type KilledShip = {
	stage: number
	system: number
}

export type RateParams = {
	state: GameState
	system: number
}

export type CullParams = {
	state: GameState
	limit: number
}

export type AgeParams = {
	age: number
}

export type StageRef = {
	stage: number
}

export type DesignParams = {
	state: GameState
	stage: number
}

export type RegisterParams = {
	state: GameState
	fleet: Fleet
	stage: number
	age: number
}

export type ReformParams = {
	state: GameState
	entry: VoidwormShip
	stage: number
}

export type RemoveParams = {
	state: GameState
	id: number
}
