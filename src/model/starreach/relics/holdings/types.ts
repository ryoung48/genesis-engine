import type { RelicRecordKind } from "@/model/starreach/relics/types"
import type { GameState } from "@/model/starreach/state/types"

export type StateRef = {
	state: GameState
}

export type EmpireRef = StateRef & {
	empire: number
}

export type RelicRef = EmpireRef & {
	relic: string
}

export type RecordParams = RelicRef & {
	kind: RelicRecordKind
	other: number
}

export type MoveParams = StateRef & {
	relic: string
	from: number
	to: number
}
