import type { FaunaTravel } from "@/model/starreach/actors/fauna/types"
import type { GameState } from "@/model/starreach/state/types"

export type Need = "minerals" | "asteroid"

export type ValidParams = {
	state: GameState
	system: number
	need: Need
}

export type DestinationParams = {
	state: GameState
	from: number
	need: Need
	maxJumps: number
}

export type DispatchParams = {
	state: GameState
	from: number
	kind: FaunaTravel["kind"]
}

export type OccupiedParams = {
	state: GameState
	actor: string
}

export type ArrivalParams = {
	state: GameState
	travel: FaunaTravel
}

export type SurveyedParams = {
	state: GameState
	system: number
}
