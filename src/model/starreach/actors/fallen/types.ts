import type { GameState } from "@/model/starreach/state/types"

export type StateRef = {
	state: GameState
}

export type EmpireRef = StateRef & {
	empire: number
}

export type ZoneRef = StateRef & {
	empire: number
}

export type HoldersParams = StateRef & {
	original: number | undefined // [JUSTIFICATION] undefined asks for every fallen world, a number only for that empire's own original worlds
}

export type GrowingParams = StateRef & {
	powers: { empire: number; power: number }[]
}
