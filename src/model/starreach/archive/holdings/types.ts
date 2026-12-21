import type { GameState } from "@/model/starreach/state/types"

export type StateRef = {
	state: GameState
}

export type EmpireRef = StateRef & {
	empire: number
}

export type SpecimenRef = EmpireRef & {
	specimen: string
}

export type IdRef = {
	id: string
}
