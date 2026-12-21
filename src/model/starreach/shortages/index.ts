import { ACTOR_ROSTER } from "@/model/starreach/actors/roster"
import { CONDITIONS } from "@/model/starreach/conditions"
import { PROGRESSION } from "@/model/starreach/leaders/progression"
import type { ModifierQuery, ModifierSet } from "@/model/starreach/modifiers/types"
import { BANKRUPTCY } from "@/model/starreach/shortages/bankruptcy"
import type {
	AbortParams,
	AmountParams,
	ApproachAllowedParams,
	EffectsParams,
	FindParams,
	FinishParams,
	Shortage,
	ShortageParams,
	ShortageRef,
	ShortageResult,
	StateRef,
	TickParams,
} from "@/model/starreach/shortages/types"
import { SITUATION } from "@/model/starreach/situations"
import type { NativeProgress } from "@/model/starreach/situations/types"
import { TABLES } from "@/model/starreach/tables"
import type { ShortageResourceId, SituationApproachRow, SituationRow } from "@/model/starreach/tables/types"
import type { DomainRegistration } from "@/model/starreach/tick/registry/types"

const TABLE = TABLES.shortages()
const C = TABLE.constants[0]
const ROWS = new Map<ShortageResourceId, SituationRow>(TABLE.resources.map((resource) => [resource.id, SITUATION.row({ type: resource.situation })]))
const DEFAULTED_MODIFIERS = TABLE.defaulted[0].modifiers
const DEFAULTED_SCRIPT = "country_defaulted_in_situation_tooltip"

function rowOf({ resource }: Pick<Shortage, "resource">): SituationRow {
	return ROWS.get(resource)!
}

function stageOf({ shortage }: Pick<ShortageRef, "shortage">): number {
	return SITUATION.stageOf({ row: rowOf(shortage), progress: shortage.progress })
}

function find({ state, empire, resource }: FindParams): Shortage | undefined {
	return state.shortages.active.find((shortage) => shortage.empire === empire && shortage.resource === resource)
}

function actualDeficit({ state, empire, resource }: FindParams): boolean {
	const stock = state.stockpiles[empire]!
	return stock.resources[resource] <= 0 && stock.net[resource] < 0
}

function nativeOf({ state, shortage }: ShortageRef): NativeProgress {
	const stock = state.stockpiles[shortage.empire]!
	const resource = shortage.resource
	const net = stock.net[resource]
	return {
		total: null,
		checks: {
			has_actual_deficit: () => actualDeficit({ state, empire: shortage.empire, resource }),
			resource_income_compare: () => net >= 0,
			has_negative_income_with_stockpile: () => net < 0 && stock.resources[resource] > 0,
		},
		values: {
			deficit_situation_progress_value: () => {
				const ratio = (net + stock.spent[resource]) / stock.spent[resource]
				return Math.min(C.progressMax, (C.progressBase - ratio) * C.progressMult)
			},
		},
	}
}

function monthlyProgress({ state, shortage }: ShortageRef): number {
	return SITUATION.monthlyDelta({ row: rowOf(shortage), native: nativeOf({ state, shortage }) })
}

function bailoutScale({ state }: StateRef): number {
	const years = state.day / PROGRESSION.DAYS_PER_YEAR
	return Math.min(C.bailoutScaleMax, Math.floor(years / C.bailoutYearsPerStep) + C.bailoutScaleBase)
}

function bailoutAmount({ state, resource }: AmountParams): number {
	return ROWS.get(resource)!.onAbort.find((op) => op.op === "add-resource" && op.name === resource)!.amount * bailoutScale({ state })
}

function bailout({ state, shortage }: ShortageRef): void {
	SITUATION.run({ state, ops: rowOf(shortage).onAbort, empire: shortage.empire, scale: bailoutScale({ state }), handlers: SITUATION.handlers({}) })
}

function finish({ state, shortage, outcome }: FinishParams): void {
	state.shortages.active = state.shortages.active.filter((entry) => entry !== shortage)
	state.shortages.records.push({ empire: shortage.empire, resource: shortage.resource, start: shortage.start, end: state.day, peak: shortage.peak, outcome })
}

function abort({ state, shortage }: AbortParams): void {
	bailout({ state, shortage })
	finish({ state, shortage, outcome: "aborted" })
}

function bankrupt({ state, shortage }: ShortageRef): void {
	bailout({ state, shortage })
	BANKRUPTCY.apply({ state, empire: shortage.empire })
	finish({ state, shortage, outcome: "bankruptcy" })
	for (const other of state.shortages.active.filter((entry) => entry.empire === shortage.empire)) abort({ state, shortage: other })
}

function advance({ state, shortage }: ShortageRef): void {
	const row = rowOf(shortage)
	const result = SITUATION.advance({ row, record: shortage, delta: monthlyProgress({ state, shortage }) })
	if (result === "complete") SITUATION.run({ state, ops: row.onComplete, empire: shortage.empire, scale: 1, handlers: SITUATION.handlers({ scripted: { [DEFAULTED_SCRIPT]: () => bankrupt({ state, shortage }) } }) })
	else if (result === "fail") SITUATION.run({ state, ops: row.onFail, empire: shortage.empire, scale: 1, handlers: SITUATION.handlers({ destroy: () => finish({ state, shortage, outcome: "cleared" }) }) })
}

function begin({ state, empire, resource }: FindParams): void {
	const row = ROWS.get(resource)!
	state.shortages.active.push({ empire, resource, progress: row.initialProgress, approach: SITUATION.defaultApproach({ row }), start: state.day, peak: row.initialProgress })
	SITUATION.run({ state, ops: row.onStart, empire, scale: 1, handlers: SITUATION.handlers({}) })
}

function tick({ state, empire, resource, row, context }: TickParams): void {
	const found = find({ state, empire, resource })
	if (!CONDITIONS.evaluate({ predicate: row.potential, context })) {
		if (found !== undefined) state.shortages.active = state.shortages.active.filter((entry) => entry !== found)
		return
	}
	if (CONDITIONS.evaluate({ predicate: row.abortWhen, context })) {
		if (found !== undefined) abort({ state, shortage: found })
		return
	}
	if (found !== undefined) advance({ state, shortage: found })
	else if (actualDeficit({ state, empire, resource })) begin({ state, empire, resource })
}

function month({ state }: StateRef): void {
	state.shortages.defaults = state.shortages.defaults.filter((entry) => entry.until > state.day)
	for (let empire = 0; empire < state.stockpiles.length; empire++) {
		if (ACTOR_ROSTER.isActor({ state, empire })) continue
		const context = SITUATION.context({ state, empire })
		for (const resource of TABLE.resources) tick({ state, empire, resource: resource.id, row: ROWS.get(resource.id)!, context })
	}
}

function available({ state, shortage }: ShortageRef): SituationApproachRow[] {
	return SITUATION.available({ row: rowOf(shortage), context: SITUATION.context({ state, empire: shortage.empire }) })
}

function approachAllowed({ state, shortage, approach }: ApproachAllowedParams): boolean {
	return available({ state, shortage }).some((row) => row.id === approach)
}

function validate({ state, command }: ShortageParams): ShortageResult {
	const shortage = find({ state, empire: command.empire, resource: command.resource })
	if (shortage === undefined) return { accepted: false, reason: "no-shortage" }
	if (shortage.approach === command.approach) return { accepted: false, reason: "already-approach" }
	if (!approachAllowed({ state, shortage, approach: command.approach })) return { accepted: false, reason: "unavailable-approach" }
	return { accepted: true }
}

function apply({ state, command }: ShortageParams): void {
	find({ state, empire: command.empire, resource: command.resource })!.approach = command.approach
}

function addEffects({ state, shortage, archetype }: EffectsParams, total: Record<string, number>): void {
	SITUATION.modifiers({ row: rowOf(shortage), record: shortage, context: () => SITUATION.context({ state, empire: shortage.empire }), archetype, target: false }, total)
}

function modifierSource({ state, scope }: ModifierQuery): ModifierSet {
	if (scope.kind !== "empire" && scope.kind !== "group") return {}
	const active = state.shortages.active.filter((shortage) => shortage.empire === scope.empire)
	const defaulted = scope.kind === "empire" && state.shortages.defaults.some((entry) => entry.empire === scope.empire)
	if (active.length === 0 && !defaulted) return {}
	const total: Record<string, number> = {}
	const archetype = scope.kind === "group" ? state.species[scope.species]!.archetype : ""
	for (const shortage of active) addEffects({ state, shortage, archetype }, total)
	if (defaulted) for (const { key, value } of DEFAULTED_MODIFIERS) total[key] = (total[key] ?? 0) + value
	return total as ModifierSet
}

const registration: DomainRegistration = {
	modifierSources: [{ label: "Shortages", source: modifierSource }],
	aiSteps: [],
	monthlySteps: [month],
	generationSteps: [],
}

export const SHORTAGES = { registration, month, validate, apply, available, stageOf, monthlyProgress, bailoutAmount }
