import type { Colony } from "@/model/starreach/colonies/types"
import type { GameState } from "@/model/starreach/state/types"
import type { SituationStartRow } from "@/model/starreach/tables/types"

export type StateRef = {
	state: GameState
}

export type EmpireRef = StateRef & {
	empire: number
}

export type ColonyRef = StateRef & {
	colony: Colony
}

export type RowParams = StateRef & {
	row: SituationStartRow
}

export type ColonyRowParams = ColonyRef & {
	row: SituationStartRow
}

export type ActiveQuery = StateRef & {
	type: string
	empire: number
	target: number
}

export type RollParams = StateRef & {
	key: string
	chance: number
}

export type PulseParams = StateRef & {
	key: string
	period: number
	since: number
}

export type OnceParams = StateRef & {
	key: string
}

export type PolluteParams = ColonyRef & {
	empire: number
}

export type EnclaveRef = StateRef & {
	enclave: number
}

export type PayoutParams = StateRef & {
	id: number
}
