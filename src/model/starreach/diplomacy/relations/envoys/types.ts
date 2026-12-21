import type { EnvoyMode } from "@/model/starreach/diplomacy/relations/types"
import type { GameState } from "@/model/starreach/state/types"

export type EnvoyRef = {
	state: GameState
	empire: number
	target: number
}

export type EnvoyAssignRef = EnvoyRef & {
	mode: EnvoyMode
}

export type EnvoyEmpireRef = {
	state: GameState
	empire: number
}

export type PullRef = {
	state: GameState
	holder: number
	target: number
}
