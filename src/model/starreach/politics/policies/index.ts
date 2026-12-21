import { PROGRESSION } from "@/model/starreach/leaders/progression"
import { CONDITIONS } from "@/model/starreach/conditions"
import type { EmpireContext } from "@/model/starreach/conditions/types"
import { MODIFIERS } from "@/model/starreach/modifiers"
import type { ModifierQuery, ModifierSet, Stamped } from "@/model/starreach/modifiers/types"
import type {
	EmpirePolicies,
	EmpireRef,
	FlagsParams,
	ChangeableRef,
	ContextGroupRef,
	ContextRef,
	GroupRef,
	StartRef,
	PolicyParams,
	PolicyResult,
} from "@/model/starreach/politics/policies/types"
import { COMMUNITY_SCOPES } from "@/model/starreach/diplomacy/community/scopes"
import { PERSONALITY } from "@/model/starreach/diplomacy/relations/personality"
import { RELATIONS } from "@/model/starreach/diplomacy/relations"
import { SUBJECT_RECORDS } from "@/model/starreach/diplomacy/subjects/records"
import { PREFERENCE_POLICY } from "@/model/starreach/designs/preferences/policy"
import { OUTPOSTS } from "@/model/starreach/territory/outposts"
import { SHROUD_OBJECTIVES } from "@/model/starreach/shroud/objectives"
import { TABLES } from "@/model/starreach/tables"
import type { PolicyGroup, PolicyOption } from "@/model/starreach/tables/types"
import type { DomainRegistration, StepParams } from "@/model/starreach/tick/registry/types"

const TABLE = TABLES.policies()
const POLICY_DAYS = TABLE.constants[0].policyYears * PROGRESSION.DAYS_PER_YEAR
const GROUPS = new Map(TABLE.groups.map((group) => [group.id, group]))
const OPTIONS = new Map(TABLE.groups.flatMap((group) => group.options.map((option) => [`${group.id}/${option.id}`, option] as const)))
const EFFECTS = new Map([...OPTIONS].map(([key, option]) => [key, TABLES.sumModifiers(option.modifiers)]))
const PRESET_PREFIX = "preset-"
const FALLBACK_PERSONALITY = TABLES.diplomacy().fallbackPersonality[0].id
const TRADE_GROUP = "trade-policy"
const KEEP_ALL_TRADE: Record<string, number> = { trade: 1 }

function empty(): EmpirePolicies {
	return { held: {}, changed: {}, flags: [] }
}

function context({ state, empire }: EmpireRef): EmpireContext {
	const base = COMMUNITY_SCOPES.light({ state, empire })
	const subject = SUBJECT_RECORDS.of({ state, subject: empire })
	const presets = [...SUBJECT_RECORDS.ofOverlord({ state, overlord: empire }), ...(subject === undefined ? [] : [subject])].map((record) => `${PRESET_PREFIX}${record.preset}`)
	return {
		...base,
		atWar: state.relations.relations.some((relation) => relation.kind === "war" && (relation.from === empire || relation.to === empire)),
		isSubject: subject !== undefined,
		agreements: presets,
		monthlyIncome: state.stockpiles[empire]!.net,
		validPersonality: PERSONALITY.of({ state, empire }).id !== FALLBACK_PERSONALITY,
		expansionPlan: OUTPOSTS.frontier({ state, empire }).length > 0,
		numRivals: RELATIONS.rivalsOf({ state, empire }).length,
		waystationPacts: RELATIONS.partners({ state, empire, kind: "waystation" }).length,
		preSapients: state.actors.primitives.some((native) => native.kind === "pre-sapient" && native.status === "native" && state.galaxy.systemOwner[native.system] === empire),
	}
}

function flagsOf({ held }: FlagsParams): string[] {
	return Object.entries(held).flatMap(([group, option]) => OPTIONS.get(`${group}/${option}`)?.flags ?? [])
}

function optionsIn({ context: ctx, group }: ContextGroupRef): PolicyOption[] {
	return group.options.filter(
		(option) => CONDITIONS.evaluate({ predicate: option.potential, context: ctx }) && CONDITIONS.evaluate({ predicate: option.valid, context: ctx }),
	)
}

function selectable({ state, empire, group }: GroupRef): PolicyOption[] {
	return optionsIn({ context: context({ state, empire }), group })
}

function groupsIn({ context: ctx }: ContextRef): PolicyGroup[] {
	return TABLE.groups.filter((group) => CONDITIONS.evaluate({ predicate: group.potential, context: ctx }))
}

function groups({ state, empire }: EmpireRef): PolicyGroup[] {
	return groupsIn({ context: context({ state, empire }) })
}

function held({ state, empire, group }: GroupRef): PolicyOption | undefined {
	const id = state.policies[empire]?.held[group.id]
	return id === undefined ? undefined : OPTIONS.get(`${group.id}/${id}`)
}

function cooldownOver({ state, empire, group }: GroupRef): boolean {
	const changed = state.policies[empire]!.changed[group.id]
	return changed === undefined || state.day - changed >= POLICY_DAYS
}

function lockedIn({ context: ctx, group }: ContextGroupRef): boolean {
	return !CONDITIONS.evaluate({ predicate: group.allow, context: ctx })
}

function changeableIn({ state, empire, context: ctx, group }: ChangeableRef): boolean {
	return cooldownOver({ state, empire, group }) && !lockedIn({ context: ctx, group })
}

function changeable({ state, empire, group }: GroupRef): boolean {
	return changeableIn({ state, empire, context: context({ state, empire }), group })
}

function validate({ state, command }: PolicyParams): PolicyResult {
	const ledger = state.policies[command.empire]
	if (ledger === undefined) return { accepted: false, reason: "invalid-empire" }
	const group = GROUPS.get(command.group)
	if (group === undefined) return { accepted: false, reason: "unknown-policy" }
	const option = group.options.find((row) => row.id === command.option)
	if (option === undefined) return { accepted: false, reason: "unknown-option" }
	const { empire } = command
	const ctx = context({ state, empire })
	if (!CONDITIONS.evaluate({ predicate: group.potential, context: ctx })) return { accepted: false, reason: "policy-unavailable" }
	if (!CONDITIONS.evaluate({ predicate: option.potential, context: ctx })) return { accepted: false, reason: "option-unavailable" }
	if (!CONDITIONS.evaluate({ predicate: option.valid, context: ctx })) return { accepted: false, reason: "option-invalid" }
	if (ledger.held[group.id] === option.id) return { accepted: false, reason: "same-option" }
	if (!cooldownOver({ state, empire, group })) return { accepted: false, reason: "policy-cooldown" }
	if (lockedIn({ context: ctx, group })) return { accepted: false, reason: "policy-locked" }
	return { accepted: true }
}

function apply({ state, command }: PolicyParams): void {
	const ledger = state.policies[command.empire]!
	ledger.held[command.group] = command.option
	ledger.changed[command.group] = state.day
	SHROUD_OBJECTIVES.count({ state, empire: command.empire, objective: "change-policy", amount: 1 })
	ledger.flags = flagsOf({ held: ledger.held })
}

function conversions({ state, empire }: EmpireRef): Record<string, number> {
	const ledger = state.policies[empire]
	for (const [group, option] of Object.entries(ledger?.held ?? {})) {
		const row = OPTIONS.get(`${group}/${option}`)
		if (row !== undefined && Object.keys(row.conversions).length > 0) return row.conversions
	}
	return GROUPS.get(TRADE_GROUP)?.options.find((option) => option.neutral)?.conversions ?? KEEP_ALL_TRADE
}

const HELD_EFFECTS = new WeakMap<object, Stamped>()

function heldEffects(ledger: EmpirePolicies): ModifierSet {
	const total: Record<string, number> = {}
	for (const [group, option] of Object.entries(ledger.held)) {
		for (const [key, value] of Object.entries(EFFECTS.get(`${group}/${option}`) ?? {})) total[key] = (total[key] ?? 0) + value
	}
	return total as ModifierSet
}

function modifierSource({ state, scope }: ModifierQuery): ModifierSet {
	if (scope.kind !== "empire" && scope.kind !== "area") return {}
	const ledger = state.policies[scope.empire]
	if (ledger === undefined) return {}
	return MODIFIERS.stamped({ cache: HELD_EFFECTS, owner: ledger, stamp: [ledger.flags], compute: () => heldEffects(ledger) })
}

function startOption({ context: ctx, group }: ContextGroupRef): PolicyOption | undefined {
	const options = optionsIn({ context: ctx, group })
	return options.find((option) => option.neutral) ?? options[0]
}

function start({ state, empire, group, option }: StartRef): void {
	const ledger = state.policies[empire]!
	ledger.held[group] = option
	ledger.flags = flagsOf({ held: ledger.held })
}

function rolledOption({ state, empire, group }: GroupRef): string | undefined {
	const preferences = state.designs[empire]?.preferences
	return preferences === undefined ? undefined : PREFERENCE_POLICY.choices({ preferences }).find((choice) => choice.group === group.id)?.option
}

function seedEmpire({ state, empire }: EmpireRef): void {
	const ledger = state.policies[empire]!
	let ctx = context({ state, empire })
	for (const group of groupsIn({ context: ctx })) {
		if (ledger.held[group.id] !== undefined) continue
		const rolled = rolledOption({ state, empire, group })
		const option = rolled === undefined ? startOption({ context: ctx, group }) : group.options.find((row) => row.id === rolled)
		if (option === undefined) continue
		start({ state, empire, group: group.id, option: option.id })
		ctx = { ...ctx, policyFlags: ledger.flags }
	}
}

function addEmpire({ state }: StepParams): void {
	state.policies.push(empty())
	seedEmpire({ state, empire: state.policies.length - 1 })
}

function seed({ state }: StepParams): void {
	state.policies = state.species.map(() => empty())
	for (let empire = 0; empire < state.policies.length; empire++) seedEmpire({ state, empire })
}

function reseed({ state, empire }: EmpireRef): void {
	state.policies[empire] = empty()
	seedEmpire({ state, empire })
}

const registration: DomainRegistration = {
	modifierSources: [{ label: "Policies", source: modifierSource }],
	aiSteps: [],
	monthlySteps: [],
	generationSteps: [seed],
}

export const POLICIES = {
	addEmpire,
	seedEmpire,
	reseed,
	POLICY_DAYS,
	registration,
	validate,
	apply,
	start,
	groups,
	groupsIn,
	selectable,
	optionsIn,
	held,
	changeable,
	changeableIn,
	conversions,
	context,
}
