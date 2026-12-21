import type { PathRecord } from "@/model/starreach/crisis-paths/types"
import type { GameState } from "@/model/starreach/state/types"

export type CrucibleOrbitsRef = {
	state: GameState
	system: number
}

export type ChangeRef = {
	state: GameState
	record: PathRecord
}

export type StateRef = {
	state: GameState
}

export type StarRef = ChangeRef & {
	system: number
}

export type DevastationRef = ChangeRef & {
	colony: number
}

export type NearestRef = {
	state: GameState
	system: number
	taken: Set<number>
}

export type BodyRef = {
	state: GameState
	body: number
}

export type SystemRef = {
	state: GameState
	system: number
}
