import type { ConditionContext } from "@/model/starreach/conditions/types"
import type { GameState } from "@/model/starreach/state/types"
import type { SituationApproachRow, SituationEffectRow, SituationOpRow, SituationRow, SituationScope } from "@/model/starreach/tables/types"

export type Advancing = {
	progress: number
	peak: number
}

export type SituationProgress = Advancing & {
	approach: string
}

export type Situation = SituationProgress & {
	id: number
	type: string
	empire: number
	target: number
	startDay: number
	entered: number
	flags: string[]
	ending: SituationEnding
}

export type AppliedModifier = {
	id: string
	empire: number
	target: number
	until: number
	source: number
}

export type SituationEnding = "running" | "abort" | "destroy"

export type SituationOutcome = "complete" | "fail" | "abort"

export type SituationRecord = {
	id: number
	type: string
	empire: number
	target: number
	start: number
	end: number
	peak: number
	outcome: SituationOutcome
}

export type SituationsState = {
	active: Situation[]
	records: SituationRecord[]
	nextId: number
	applied: AppliedModifier[]
	seen: Record<number, number>
	fired: string[]
	pulses: Record<string, number>
	counters: Record<number, number>
	later: LaterEvent[]
}

export type LaterEvent = { day: number; empire: number; situation: number; event: string }

export type SituationStep = "running" | "complete" | "fail"

export type SituationHandlers = {
	scripted: Record<string, () => void>
	events: Record<string, () => void>
	flags: Record<string, (days: number) => void>
	modifiers: Record<string, (days: number) => void>
	owner: Situation | null
	scope: (() => ConditionContext) | null
	destroy: (() => void) | null
}

export type NativeProgress = {
	total: (() => number) | null
	checks: Record<string, () => boolean>
	values: Record<string, () => number>
	// [JUSTIFICATION] shortage and revolt progress carry no situation scope; their terms are unconditional.
	scope?: () => ConditionContext
}

export type SituationListing = {
	id: string
	type: string
	empire: number
	target: number
	stage: number
	progress: number
	approach: string
}

export type StateRef = {
	state: GameState
}

export type RowRef = {
	row: SituationRow
}

export type TypeRef = {
	type: string
}

export type EmpireRef = {
	state: GameState
	empire: number
}

export type StageParams = RowRef & {
	progress: number
}

export type AdvanceParams = RowRef & {
	record: Advancing
	delta: number
}

export type MonthlyParams = RowRef & {
	native: NativeProgress
}

export type AvailableParams = RowRef & {
	context: ConditionContext
}

export type BestParams = {
	candidates: readonly SituationApproachRow[]
	stage: number
}

export type PickParams = BestParams & {
	context: ConditionContext
}

export type ModifiersParams = RowRef & {
	record: SituationProgress
	context: () => ConditionContext
	archetype: string
	target: boolean
}

export type ProjectStartParams = { state: GameState; empire: number; id: string } // M43

export type ProjectRuleParams = { rule: (params: ProjectStartParams) => void } // M43

export type StoryRuleParams = { rule: (params: StoryEventParams) => boolean } // M43

export type ScriptedParams = { state: GameState; empire: number; name: string } // M43d

export type ScriptedRuleParams = { rule: (params: ScriptedParams) => boolean } // M43d

export type StoryEventParams = { state: GameState; empire: number; event: string }

export type RunParams = {
	state: GameState
	ops: readonly SituationOpRow[]
	empire: number
	scale: number
	handlers: SituationHandlers
}

export type StartParams = {
	state: GameState
	type: string
	empire: number
	target: number
}

export type FirstEnterParams = RowRef & {
	event: string
}

export type SituationRef = {
	state: GameState
	situation: Situation
}

export type FinishParams = SituationRef & {
	outcome: SituationOutcome
}

export type ApproachParams = SituationRef & {
	approach: string
}

export type SituationRejection = "no-situation" | "not-owner" | "already-approach" | "unavailable-approach" | "locked" | "unaffordable"

export type SituationResult = { accepted: true } | { accepted: false; reason: SituationRejection }

export type ValidateParams = {
	state: GameState
	id: number
	empire: number
	approach: string
}

export type WeightParams = {
	approach: SituationApproachRow
	stage: number
}

export type EffectRowsParams = {
	rows: readonly SituationEffectRow[]
	context: () => ConditionContext
	archetype: string
	target: boolean
}

export type StageStartParams = RowRef & {
	stage: number
}

export type DispatchParams = {
	state: GameState
	op: SituationOpRow
	empire: number
	scale: number
	handlers: SituationHandlers
}

export type CreatedParams = {
	state: GameState
	created: Situation
}

export type ScopeParams = {
	state: GameState
	situation: Situation
}

export type ScopeWithParams = ScopeParams & {
	scope: SituationScope
}

export type EventParams = {
	state: GameState
	event: string
	empire: number
	handlers: SituationHandlers
}

export type ResourcesParams = SituationRef & {
	row: SituationRow
	native: NativeProgress
}

export type ModifierParams = {
	state: GameState
	op: SituationOpRow
	empire: number
	handlers: SituationHandlers
}

export type EndingParams = SituationRef & {
	step: SituationStep
}

export type FireParams = SituationRef & {
	event: string
}

export type AppliedParams = {
	state: GameState
	empire: number
	target: number
	total: Record<string, number>
}

export type ApproachOfParams = RowRef & {
	situation: Situation
}

export type EndNowParams = SituationRef & {
	silent: boolean
}

export type WeightedParams = {
	approach: SituationApproachRow
	stage: number
	context: ConditionContext
}
