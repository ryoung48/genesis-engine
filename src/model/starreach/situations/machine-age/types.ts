import type { GameState } from "@/model/starreach/state/types"

export type StateRef = {
	state: GameState
}

export type EmpireRef = StateRef & {
	empire: number
}

export type TypeRef = EmpireRef & {
	type: string
}

export type BuildingRef = EmpireRef & {
	building: string
}

export type RecordRef = StateRef & {
	record: GameState["situations"]["records"][number]
}
