import type { DefenseProfile } from "@/model/starreach/designs/counter/types"
import type { Fleet } from "@/model/starreach/fleets/types"
import type { GameState } from "@/model/starreach/state/types"

export type CompositionState = {
	profiles: DefenseProfile[]
}

export type ObserveParams = {
	state: GameState
	empire: number
	enemies: readonly Fleet[]
}

export type BlendParams = {
	profile: DefenseProfile
	sample: DefenseProfile
}

export type SampleParams = {
	state: GameState
	enemies: readonly Fleet[]
}

export type EnemiesAtParams = {
	state: GameState
	empire: number
	system: number
}
