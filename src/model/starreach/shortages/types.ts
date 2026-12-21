import type { EmpireContext } from "@/model/starreach/conditions/types"
import type { GameState } from "@/model/starreach/state/types"
import type { ShortageResourceId, SituationRow } from "@/model/starreach/tables/types"

export type Shortage = {
	empire: number
	resource: ShortageResourceId
	progress: number
	approach: string
	start: number
	peak: number
}

export type ShortageOutcome = "bankruptcy" | "cleared" | "aborted"

export type ShortageRecord = {
	empire: number
	resource: ShortageResourceId
	start: number
	end: number
	peak: number
	outcome: ShortageOutcome
}

export type Defaulted = {
	empire: number
	until: number
}

export type ShortagesState = {
	active: Shortage[]
	records: ShortageRecord[]
	defaults: Defaulted[]
}

export type SetShortageApproachCommand = {
	kind: "set-shortage-approach"
	empire: number
	resource: ShortageResourceId
	approach: string
}

export type ShortageRejection = "no-shortage" | "not-owner" | "already-approach" | "unavailable-approach"

export type ShortageResult = { accepted: true } | { accepted: false; reason: ShortageRejection }

export type ShortageParams = {
	state: GameState
	command: SetShortageApproachCommand
}

export type StateRef = {
	state: GameState
}

export type ShortageRef = {
	state: GameState
	shortage: Shortage
}

export type FindParams = {
	state: GameState
	empire: number
	resource: ShortageResourceId
}

export type FinishParams = ShortageRef & {
	outcome: ShortageOutcome
}

export type AbortParams = ShortageRef

export type AmountParams = {
	state: GameState
	resource: ShortageResourceId
}

export type EffectsParams = {
	state: GameState
	shortage: Shortage
	archetype: string
}

export type ApproachAllowedParams = ShortageRef & {
	approach: string
}

export type TickParams = {
	state: GameState
	empire: number
	resource: ShortageResourceId
	row: SituationRow
	context: EmpireContext
}
