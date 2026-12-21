import type { GameState } from "@/model/starreach/state/types"

export type CountryRef = {
	country: string
}

export type ActorParams = {
	state: GameState
	country: string
	system: number
}

export type EmpireOfParams = {
	state: GameState
	actor: string
}
