import { CONDITIONS } from "@/model/starreach/conditions"
import type { ConditionContext, EmpireContext } from "@/model/starreach/conditions/types"
import { EMPIRE_TYPES } from "@/model/starreach/empire-types"
import { FLAGS } from "@/model/starreach/flags" // M40
import type { ModifierQuery, ModifierSet } from "@/model/starreach/modifiers/types"
import { SITUATION_CONTEXT } from "@/model/starreach/situations/context"
import { SITUATION_NATIVES } from "@/model/starreach/situations/natives"
import type {
	AdvanceParams,
	ProjectRuleParams,
	ScriptedRuleParams,
	ScriptedParams,
	StoryRuleParams,
	StoryEventParams,
	ProjectStartParams,
	ApproachParams,
	AppliedParams,
	ApproachOfParams,
	EndNowParams,
	CreatedParams,
	DispatchParams,
	EventParams,
	ModifierParams,
	PickParams,
	ResourcesParams,
	ScopeParams,
	ScopeWithParams,
	EffectRowsParams,
	EndingParams,
	FireParams,
	AvailableParams,
	BestParams,
	EmpireRef,
	FinishParams,
	FirstEnterParams,
	ModifiersParams,
	MonthlyParams,
	RowRef,
	RunParams,
	Situation,
	SituationHandlers,
	SituationListing,
	SituationRef,
	SituationResult,
	SituationStep,
	StageParams,
	StageStartParams,
	StartParams,
	StateRef,
	TypeRef,
	ValidateParams,
	WeightParams,
	WeightedParams,
} from "@/model/starreach/situations/types"
import { STATE } from "@/model/starreach/state"
import { TABLES } from "@/model/starreach/tables"
import type { SituationApproachRow, SituationEventRow, SituationModifierRow, SituationRow } from "@/model/starreach/tables/types"
import type { DomainRegistration } from "@/model/starreach/tick/registry/types"

let indexed = new Map<string, SituationRow>()
let counted = -1
const STOCK_CAPS = TABLES.economy().constants[0].stockpileCaps
const LOCKED = "locked"
const NO_HANDLERS: SituationHandlers = { scripted: {}, events: {}, flags: {}, modifiers: {}, owner: null, scope: null, destroy: null }
const MAX_EVENT_DEPTH = 8
const STANDARDS = ["cyberization-standards-full", "cyberization-standards-limited"] // M40b: the cyberization_standards policy is held as a country flag (policies/01_policies_machine_age.txt:127-276)
const PROJECT_PREFIX = "project:" // M43
let projectRule: (params: ProjectStartParams) => void = () => {} // M43: installed by the registry (events/projects imports this module)
let storyRule: (params: StoryEventParams) => boolean = () => false // M43: an event that runs as a story event (compiled from its own file text), installed by the registry
let scriptedRule: (params: ScriptedParams) => boolean = () => false // M43d: a scripted op no handler of the caller names (the infernal world changes), installed by the registry
let eventDepth = 0
let eventIndex: Map<string, SituationEventRow> | null = null
let modifierIndex: Map<string, SituationModifierRow> | null = null

function eventRows(): Map<string, SituationEventRow> {
	eventIndex ??= new Map(TABLES.situations().events.map((entry) => [entry.id, entry]))
	return eventIndex
}

function modifierRows(): Map<string, SituationModifierRow> {
	modifierIndex ??= new Map(TABLES.situations().modifiers.map((entry) => [entry.id, entry]))
	return modifierIndex
}

function rows(): Map<string, SituationRow> {
	const table = TABLES.situations().situations
	if (table.length !== counted) {
		indexed = new Map(table.map((entry) => [entry.id, entry]))
		counted = table.length
	}
	return indexed
}

function row({ type }: TypeRef): SituationRow {
	return rows().get(type)!
}

function typeOfKey(key: string): string {
	return key.replaceAll("_", "-")
}

function completeAt({ row: entry }: RowRef): number {
	return entry.stages[entry.stages.length - 1]!.end
}

function stageOf({ row: entry, progress }: StageParams): number {
	const found = entry.stages.findIndex((stage) => progress < stage.end)
	return found < 0 ? entry.stages.length - 1 : found
}

function advance({ row: entry, record, delta }: AdvanceParams): SituationStep {
	record.progress += delta
	record.peak = Math.max(record.peak, record.progress)
	if (entry.permanent) {
		record.progress = Math.min(completeAt({ row: entry }), Math.max(entry.startValue, record.progress))
		return "running"
	}
	if (record.progress >= completeAt({ row: entry })) return "complete"
	if (record.progress <= entry.startValue && delta < 0) return "fail"
	return "running"
}

function context({ state, empire }: EmpireRef): EmpireContext {
	const base = EMPIRE_TYPES.context({ species: state.species[empire]!, government: state.governments[empire]!, origin: state.empireTypes[empire]!.origin })
	const traditions = state.traditions[empire]
	const owned = new Set<string>()
	for (const colony of state.colonies) if (colony.empire === empire) for (const building of colony.buildings) owned.add(building.id)
	return { ...base, techs: state.techs[empire] ?? [], traditions: traditions?.marks ?? [], ascensionPerks: traditions?.perks ?? [], policyFlags: [...(state.policies[empire]?.flags ?? []), ...STANDARDS.filter((flag) => (state.flags[empire]?.[flag] ?? 0) > 0)], flags: state.flags[empire] ?? {}, ownedBuildings: [...owned] } // M40
}

function monthlyDelta({ row: entry, native }: MonthlyParams): number {
	if (entry.monthly.native !== "") return native.total!()
	let total = entry.monthly.base
	for (const term of entry.monthly.terms) {
		if (!term.checks.every((name) => native.checks[name]?.() ?? false)) continue
		if (term.when.op !== "const" || !term.when.value) {
			if (native.scope === undefined || !CONDITIONS.evaluate({ predicate: term.when, context: native.scope() })) continue
		}
		const amount = term.value === "" ? term.amount : native.values[term.value]!()
		if (term.op === "add") total += amount
		else if (term.op === "subtract") total -= amount
		else total *= amount
	}
	return total
}

function available({ row: entry, context: scope }: AvailableParams): SituationApproachRow[] {
	return entry.approaches.filter((approach) => CONDITIONS.evaluate({ predicate: approach.potential, context: scope }) && CONDITIONS.evaluate({ predicate: approach.allow, context: scope }))
}

function weight({ approach, stage }: WeightParams): number {
	return approach.aiBase + approach.aiStageBonus.filter((bonus) => bonus.stage === stage).reduce((sum, bonus) => sum + bonus.add, 0)
}

function modelled(approach: SituationApproachRow): boolean {
	return approach.isDefault || approach.effects.length > 0
}

function best({ candidates, stage }: BestParams): SituationApproachRow {
	const pool = candidates.filter(modelled)
	return (pool.length > 0 ? pool : candidates).reduce((top, approach) => (weight({ approach, stage }) > weight({ approach: top, stage }) ? approach : top))
}

function weighted({ approach, stage, context: scope }: WeightedParams): number {
	const scripted = approach.aiWeight.base > 0 || approach.aiWeight.modifiers.length > 0
	return scripted ? CONDITIONS.weight({ weight: approach.aiWeight, context: scope }) : weight({ approach, stage })
}

function pick({ candidates, stage, context: scope }: PickParams): SituationApproachRow {
	return candidates.reduce((top, approach) => (weighted({ approach, stage, context: scope }) > weighted({ approach: top, stage, context: scope }) ? approach : top))
}

function defaultApproach({ row: entry }: RowRef): string {
	return entry.approaches.find((approach) => approach.isDefault)!.id
}

function stageName({ row: entry, progress }: StageParams): string {
	return entry.stages[stageOf({ row: entry, progress })]!.id
}

function scopeOf({ state, situation }: ScopeParams): () => ConditionContext {
	return scopeWith({ state, situation, scope: row({ type: situation.type }).scope })
}

function lightScopeOf({ state, situation }: ScopeParams): () => ConditionContext {
	return scopeWith({ state, situation, scope: "country" })
}

function scopeWith({ state, situation, scope }: ScopeWithParams): () => ConditionContext {
	let memo: ConditionContext | null = null
	const entry = row({ type: situation.type })
	return () => (memo ??= SITUATION_CONTEXT.of({ state, situation, scope, empire: context({ state, empire: situation.empire }), stage: stageName({ row: entry, progress: situation.progress }) }))
}

function addEffects({ rows, context: source, archetype, target }: EffectRowsParams, total: Record<string, number>): void {
	let resolved: ConditionContext | null = null
	for (const effect of rows) {
		if (effect.archetype !== archetype || effect.target !== target) continue
		if (effect.when.op !== "const" || !effect.when.value) {
			resolved ??= source()
			if (!CONDITIONS.evaluate({ predicate: effect.when, context: resolved })) continue
		}
		for (const { key, value } of effect.modifiers) total[key] = (total[key] ?? 0) + value
	}
}

function modifiers({ row: entry, record, context: source, archetype, target }: ModifiersParams, total: Record<string, number>): void {
	const stage = entry.stages[stageOf({ row: entry, progress: record.progress })]!
	addEffects({ rows: stage.effects, context: source, archetype, target }, total)
	addEffects({ rows: entry.approaches.find((approach) => approach.id === record.approach)!.effects, context: source, archetype, target }, total)
	addEffects({ rows: entry.effects, context: source, archetype, target }, total)
}

function firstEnterStage({ row: entry, event }: FirstEnterParams): number {
	return entry.stages.findIndex((stage) => stage.onFirstEnter.some((op) => op.op === "spawn-event" && op.name === event))
}

function stageStart({ row: entry, stage }: StageStartParams): number {
	return stage === 0 ? entry.startValue : entry.stages[stage - 1]!.end
}

function picked({ state, ops }: Pick<RunParams, "state" | "ops">): Map<number, number> {
	const found = new Map<number, number>()
	const groups = new Map<number, Map<number, number>>()
	for (const op of ops) {
		if (op.group === 0) continue
		const branches = groups.get(op.group) ?? new Map<number, number>()
		branches.set(op.branch, op.weight)
		groups.set(op.group, branches)
	}
	if (groups.size === 0) return found
	const rng = STATE.rng({ state })
	for (const [group, branches] of groups) {
		let roll = rng.random() * [...branches.values()].reduce((sum, value) => sum + value, 0)
		for (const [branch, branchWeight] of branches) {
			roll -= branchWeight
			if (roll < 0) {
				found.set(group, branch)
				break
			}
		}
	}
	return found
}

function run({ state, ops, empire, scale, handlers }: RunParams): void {
	let resolved: ConditionContext | null = null
	const chosen = picked({ state, ops })
	for (const op of ops) {
		if (op.group !== 0 && chosen.get(op.group) !== op.branch) continue
		if (op.guard.op !== "const" || !op.guard.value) {
			resolved ??= handlers.scope?.() ?? context({ state, empire })
			if (!CONDITIONS.evaluate({ predicate: op.guard, context: resolved })) continue
		}
		dispatch({ state, op, empire, scale, handlers })
	}
}

function applyModifier({ state, op, empire, handlers }: ModifierParams): void {
	if (handlers.modifiers[op.name] !== undefined) {
		handlers.modifiers[op.name]!(op.days)
		return
	}
	if (!modifierRows().has(op.name)) return
	const owner = handlers.owner
	state.situations.applied.push({ id: op.name, empire, target: op.target && owner !== null ? owner.target : -1, until: op.days > 0 ? state.day + op.days : -1, source: owner?.id ?? -1 })
}

function addMonthlyResource({ state, op, empire }: ModifierParams): void {
	const stock = state.stockpiles[empire]!
	const resources = stock.resources as Record<string, number>
	const net = (stock.net as Record<string, number>)[op.name]
	if (resources[op.name] === undefined || net === undefined) return
	const amount = Math.min(op.cap > 0 ? op.cap : Number.POSITIVE_INFINITY, Math.max(op.floor, op.amount * Math.max(0, net)))
	resources[op.name] = Math.min(STOCK_CAPS[op.name] ?? Number.POSITIVE_INFINITY, resources[op.name]! + amount)
}

function dispatchOwned({ op, handlers }: Pick<DispatchParams, "op" | "handlers">): boolean {
	const owner = handlers.owner
	if (owner === null) return false
	if (op.op === "add-progress") owner.progress += op.amount
	else if (op.op === "abort") owner.ending = owner.ending === "destroy" ? "destroy" : "abort"
	else if (op.op === "set-approach") owner.approach = row({ type: owner.type }).approaches.some((approach) => approach.id === op.name) ? op.name : owner.approach
	else if (op.op === "remove-flag") owner.flags = owner.flags.filter((flag) => flag !== op.name)
	else if (op.op === "set-flag") {
		if (!owner.flags.includes(op.name)) owner.flags.push(op.name)
	} else return false
	return true
}

function dispatch({ state, op, empire, scale, handlers }: DispatchParams): void {
	if (op.op === "set-flag") handlers.flags[op.name]?.(op.days)
	if (op.op === "set-country-flag") FLAGS.raise({ state, empire, flag: op.name }) // M40
	else if (op.op === "remove-country-flag") delete FLAGS.of({ state, empire })[op.name] // M40
	if (dispatchOwned({ op, handlers })) return
	if (op.op === "add-resource") {
		const resources = state.stockpiles[empire]!.resources as Record<string, number>
		resources[op.name] = Math.min(STOCK_CAPS[op.name] ?? Number.POSITIVE_INFINITY, resources[op.name]! + op.amount * (op.scaled ? scale : 1))
	} else if (op.op === "add-monthly-resource") addMonthlyResource({ state, op, empire, handlers })
	else if (op.op === "add-modifier") applyModifier({ state, op, empire, handlers })
	else if (op.op === "spawn-event") {
		if (op.days > 0 && (handlers.owner !== null || Object.keys(handlers.scripted).length === 0)) state.situations.later.push({ day: state.day + op.days, empire, situation: handlers.owner?.id ?? -1, event: op.name }) // M43d: the days, months or years of the spawn, delivered at the first monthly step on or after the due day
		else fireNow({ state, event: op.name, empire, handlers })
	} else if (op.op === "scripted") {
		if (op.name.startsWith(PROJECT_PREFIX) && handlers.scripted[op.name] === undefined) projectRule({ state, empire, id: op.name.slice(PROJECT_PREFIX.length) }) // M43
		else if (handlers.scripted[op.name] !== undefined) handlers.scripted[op.name]!()
		else scriptedRule({ state, empire, name: op.name }) // M43d
	}
	else if (op.op === "destroy") {
		if (handlers.destroy !== null) handlers.destroy()
		else if (handlers.owner !== null) handlers.owner.ending = "destroy"
	} else if (op.op === "start-situation" && rows().has(typeOfKey(op.name))) start({ state, type: typeOfKey(op.name), empire, target: -1 })
}

function fireNow({ state, event, empire, handlers }: EventParams): void {
	if (handlers.events[event] !== undefined) handlers.events[event]!()
	else if (!storyRule({ state, empire, event })) fireEvent({ state, event, empire, handlers })
}

function deliver({ state }: StateRef): void {
	const due = state.situations.later.filter((entry) => entry.day <= state.day)
	if (due.length === 0) return
	state.situations.later = state.situations.later.filter((entry) => entry.day > state.day)
	for (const entry of due) {
		const situation = state.situations.active.find((candidate) => candidate.id === entry.situation)
		fireNow({ state, event: entry.event, empire: entry.empire, handlers: situation === undefined ? NO_HANDLERS : handlersOf({ state, created: situation }) })
	}
}

function fireEvent({ state, event, empire, handlers }: EventParams): void {
	const entry = eventRows().get(event)
	if (entry === undefined || eventDepth >= MAX_EVENT_DEPTH) return
	const scope = handlers.scope?.() ?? context({ state, empire })
	if (!CONDITIONS.evaluate({ predicate: entry.when, context: scope })) return
	eventDepth += 1
	try {
		run({ state, ops: entry.immediate, empire, scale: 1, handlers })
		const options = entry.options.filter((option) => CONDITIONS.evaluate({ predicate: option.when, context: scope }))
		if (options.length > 0) run({ state, ops: options.reduce((top, option) => (option.aiWeight > top.aiWeight ? option : top)).ops, empire, scale: 1, handlers })
		run({ state, ops: entry.after, empire, scale: 1, handlers })
	} finally {
		eventDepth -= 1
	}
}

function start({ state, type, empire, target }: StartParams): Situation {
	const entry = row({ type })
	const created: Situation = { id: state.situations.nextId, type, empire, target, progress: entry.initialProgress, approach: defaultApproach({ row: entry }), startDay: state.day, peak: entry.initialProgress, entered: stageOf({ row: entry, progress: entry.initialProgress }), flags: [], ending: "running" }
	state.situations.nextId += 1
	state.situations.active.push(created)
	run({ state, ops: entry.onStart, empire, scale: 1, handlers: handlersOf({ state, created }) })
	run({ state, ops: entry.stages[created.entered]!.onFirstEnter, empire, scale: 1, handlers: handlersOf({ state, created }) })
	return created
}

function setProjectRule({ rule }: ProjectRuleParams): void { // M43
	projectRule = rule
}

function setScriptedRule({ rule }: ScriptedRuleParams): void { // M43d
	scriptedRule = rule
}

function setStoryRule({ rule }: StoryRuleParams): void { // M43
	storyRule = rule
}

function handlers(overrides: Partial<SituationHandlers>): SituationHandlers {
	return { ...NO_HANDLERS, ...overrides }
}

function handlersOf({ state, created }: CreatedParams): SituationHandlers {
	return { ...NO_HANDLERS, owner: created, scope: scopeOf({ state, situation: created }) }
}

function finish({ state, situation, outcome }: FinishParams): void {
	state.situations.active = state.situations.active.filter((entry) => entry !== situation)
	state.situations.applied = state.situations.applied.filter((entry) => entry.source !== situation.id)
	state.situations.records.push({ id: situation.id, type: situation.type, empire: situation.empire, target: situation.target, start: situation.startDay, end: state.day, peak: situation.peak, outcome })
}

function endings({ state, situation, step: result }: EndingParams): void {
	const entry = row({ type: situation.type })
	run({ state, ops: result === "complete" ? entry.onComplete : entry.onFail, empire: situation.empire, scale: 1, handlers: handlersOf({ state, created: situation }) })
	finish({ state, situation, outcome: result === "complete" ? "complete" : "fail" })
}

function enterStages({ state, situation }: SituationRef): void {
	const entry = row({ type: situation.type })
	const now = stageOf({ row: entry, progress: situation.progress })
	for (let stage = situation.entered + 1; stage <= now; stage++) run({ state, ops: entry.stages[stage]!.onFirstEnter, empire: situation.empire, scale: 1, handlers: handlersOf({ state, created: situation }) })
	situation.entered = Math.max(situation.entered, now)
}

function fireEvents({ state, situation }: SituationRef): void {
	const entry = row({ type: situation.type })
	if (entry.monthlyEvents.length === 0) return
	const rng = STATE.rng({ state })
	const random = entry.monthlyEvents.filter((event) => event.weight > 0)
	for (const event of entry.monthlyEvents.filter((item) => item.weight === 0)) fire({ state, situation, event: event.event })
	if (random.length === 0) return
	const total = random.reduce((sum, event) => sum + event.weight, 0) + entry.monthlyNull
	let roll = rng.random() * total
	for (const event of random) {
		roll -= event.weight
		if (roll < 0) {
			fire({ state, situation, event: event.event })
			return
		}
	}
}

function fire({ state, situation, event }: FireParams): void {
	fireEvent({ state, event, empire: situation.empire, handlers: handlersOf({ state, created: situation }) })
}

function approachOf({ row: entry, situation }: ApproachOfParams): SituationApproachRow {
	return entry.approaches.find((approach) => approach.id === situation.approach)!
}

function pay({ state, situation, row: entry, native }: ResourcesParams): void {
	const stage = entry.stages[stageOf({ row: entry, progress: situation.progress })]!
	const stock = state.stockpiles[situation.empire]!.resources as Record<string, number>
	const scope = scopeOf({ state, situation })
	for (const item of [...stage.resources, ...approachOf({ row: entry, situation }).resources]) {
		if (item.kind === "cost" || stock[item.resource] === undefined) continue
		if ((item.when.op !== "const" || !item.when.value) && !CONDITIONS.evaluate({ predicate: item.when, context: scope() })) continue
		const amount = item.amount * (item.multiplier === "" ? 1 : (native.values[item.multiplier]?.() ?? 1))
		stock[item.resource] = item.kind === "produces" ? Math.min(STOCK_CAPS[item.resource] ?? Number.POSITIVE_INFINITY, stock[item.resource]! + amount) : Math.max(0, stock[item.resource]! - amount)
	}
}

function affordable({ state, situation, approach }: ApproachParams): boolean {
	const entry = row({ type: situation.type })
	const stock = state.stockpiles[situation.empire]!.resources as Record<string, number>
	return entry.approaches.find((item) => item.id === approach)!.resources.filter((item) => item.kind === "cost").every((item) => (stock[item.resource] ?? 0) >= item.amount)
}

function endNow({ state, situation, silent }: EndNowParams): void {
	if (!silent) run({ state, ops: row({ type: situation.type }).onAbort, empire: situation.empire, scale: 1, handlers: handlersOf({ state, created: situation }) })
	finish({ state, situation, outcome: "abort" })
}

function lost({ state, situation }: SituationRef): boolean {
	const entry = row({ type: situation.type })
	if (entry.scope !== "colony" || !entry.lostTarget) return false
	const colony = state.colonies[situation.target]
	return colony === undefined || colony.empire !== situation.empire
}

function step({ state, situation }: SituationRef): void {
	const entry = row({ type: situation.type })
	if (lost({ state, situation })) {
		endNow({ state, situation, silent: false })
		return
	}
	const scope = scopeOf({ state, situation })
	if (!CONDITIONS.evaluate({ predicate: entry.potential, context: scope() })) {
		state.situations.active = state.situations.active.filter((item) => item !== situation)
		return
	}
	if (CONDITIONS.evaluate({ predicate: entry.abortWhen, context: scope() })) {
		endNow({ state, situation, silent: false })
		return
	}
	const native = { ...SITUATION_NATIVES.of({ state, situation }), scope }
	pay({ state, situation, row: entry, native })
	const result = advance({ row: entry, record: situation, delta: monthlyDelta({ row: entry, native }) })
	if (result !== "running") {
		endings({ state, situation, step: result })
		return
	}
	enterStages({ state, situation })
	if (situation.ending === "running") fireEvents({ state, situation })
	if (situation.ending !== "running") endNow({ state, situation, silent: situation.ending === "destroy" })
}

function month({ state }: StateRef): void {
	state.situations.applied = state.situations.applied.filter((entry) => entry.until < 0 || entry.until > state.day)
	deliver({ state })
	for (const situation of [...state.situations.active]) step({ state, situation })
}

function listing({ state }: StateRef): SituationListing[] {
	return state.situations.active.map((situation) => ({ id: `situation:${situation.id}`, type: situation.type, empire: situation.empire, target: situation.target, stage: stageOf({ row: row({ type: situation.type }), progress: situation.progress }), progress: situation.progress, approach: situation.approach }))
}

function validate({ state, id, empire, approach }: ValidateParams): SituationResult {
	const situation = state.situations.active.find((entry) => entry.id === id)
	if (situation === undefined) return { accepted: false, reason: "no-situation" }
	if (situation.empire !== empire) return { accepted: false, reason: "not-owner" }
	if (situation.approach === approach) return { accepted: false, reason: "already-approach" }
	if (situation.flags.includes(LOCKED)) return { accepted: false, reason: "locked" }
	if (!available({ row: row({ type: situation.type }), context: scopeOf({ state, situation })() }).some((entry) => entry.id === approach)) return { accepted: false, reason: "unavailable-approach" }
	if (!affordable({ state, situation, approach })) return { accepted: false, reason: "unaffordable" }
	return { accepted: true }
}

function choose({ state, situation, approach }: ApproachParams): void {
	const stock = state.stockpiles[situation.empire]!.resources as Record<string, number>
	for (const item of row({ type: situation.type }).approaches.find((entry) => entry.id === approach)!.resources) {
		if (item.kind === "cost" && stock[item.resource] !== undefined) stock[item.resource] = Math.max(0, stock[item.resource]! - item.amount)
	}
	situation.approach = approach
}

function modifierSource({ state, scope }: ModifierQuery): ModifierSet {
	const total: Record<string, number> = {}
	if (scope.kind === "colony") {
		for (const situation of state.situations.active) {
			if (situation.target !== scope.colony || situation.empire !== state.colonies[scope.colony]?.empire) continue
			modifiers({ row: row({ type: situation.type }), record: situation, context: lightScopeOf({ state, situation }), archetype: "", target: true }, total)
		}
		appliedInto({ state, empire: state.colonies[scope.colony]?.empire ?? -1, target: scope.colony, total })
		return total as ModifierSet
	}
	if (scope.kind !== "empire" && scope.kind !== "group") return {}
	const archetype = scope.kind === "group" ? state.species[scope.species]!.archetype : ""
	for (const situation of state.situations.active) {
		if (situation.empire !== scope.empire) continue
		modifiers({ row: row({ type: situation.type }), record: situation, context: lightScopeOf({ state, situation }), archetype, target: false }, total)
	}
	if (scope.kind === "empire") appliedInto({ state, empire: scope.empire, target: -1, total })
	return total as ModifierSet
}

function appliedInto({ state, empire, target, total }: AppliedParams): void {
	for (const entry of state.situations.applied) {
		if (entry.empire !== empire || entry.target !== target) continue
		for (const { key, value } of modifierRows().get(entry.id)!.modifiers) total[key] = (total[key] ?? 0) + value
	}
}

const registration: DomainRegistration = {
	modifierSources: [{ label: "Situations", source: modifierSource }],
	aiSteps: [],
	monthlySteps: [month],
	generationSteps: [],
}

export const SITUATION = { registration, setProjectRule, setStoryRule, setScriptedRule, row, typeOfKey, completeAt, stageOf, stageName, stageStart, firstEnterStage, advance, context, scopeOf, monthlyDelta, available, affordable, best, pick, weight, defaultApproach, modifiers, run, start, month, handlers, listing, validate, choose }
