import { MODIFIERS } from "@/model/starreach/modifiers"
import { CONDITIONS } from "@/model/starreach/conditions"
import { EMPIRE_TYPES } from "@/model/starreach/empire-types"
import type {
	CompareParams,
	GateScope,
	GateScopeParams,
	HoldsParams,
	ResolveParams,
	ResolveSetParams,
	GateContextParams,
	WeightParams,
} from "@/model/starreach/leaders/gates/types"
import type { ModifierSet } from "@/model/starreach/modifiers/types"
import { TABLES } from "@/model/starreach/tables"
import type { ModifierEntry } from "@/model/starreach/tables/types"

function compare({ left, cmp, right }: CompareParams): boolean {
	if (cmp === "=") return left === right
	if (cmp === "<") return left < right
	if (cmp === ">") return left > right
	if (cmp === "<=") return left <= right
	if (cmp === ">=") return left >= right
	return left !== right
}

function scope({ state, empire, subject, pool }: GateScopeParams): GateScope {
	return { state, empire, subject, pool, context: MODIFIERS.memo({ key: `gate-context:${empire}`, compute: () => contextOf({ state, empire }) }) }
}

function contextOf({ state, empire }: GateContextParams): GateScope["context"] {
	const context = EMPIRE_TYPES.context({
		species: state.species[empire]!,
		government: state.governments[empire]!,
		origin: state.empireTypes[empire]!.origin,
	})
	const traditions = state.traditions[empire]
	return {
		...context,
		techs: state.techs[empire] ?? [],
		traditions: traditions?.marks ?? [],
		ascensionPerks: traditions?.perks ?? [],
		policyFlags: state.policies[empire]?.flags ?? [],
	}
}

function assigned({ scope: { subject }, kind }: { scope: GateScope; kind: string }): boolean {
	if (kind === "any") return subject.assignment.kind !== "none"
	return subject.assignment.kind === kind
}

function councilor({ scope: { subject } }: { scope: GateScope }): boolean {
	return subject.isRuler || subject.council !== ""
}

function holds({ scope: gate, predicate }: HoldsParams): boolean {
	const { subject, state, empire } = gate
	switch (predicate.op) {
		case "const":
			return predicate.value
		case "and":
			return predicate.args.every((arg) => holds({ scope: gate, predicate: arg }))
		case "or":
			return predicate.args.some((arg) => holds({ scope: gate, predicate: arg }))
		case "not":
			return !holds({ scope: gate, predicate: predicate.arg })
		case "leader-trait":
			return subject.traits.includes(predicate.value)
		case "empire-leader-trait":
			return (state.leaders[empire]?.roster ?? []).some((leader) => leader.traits.includes(predicate.value))
		case "leader-ethic":
			return subject.ethic === predicate.value
		case "leader-class":
			return subject.class === predicate.value
		case "leader-assigned":
			return assigned({ scope: gate, kind: predicate.value })
		case "leader-ruler":
			return subject.isRuler === predicate.value
		case "leader-pool":
			return gate.pool === predicate.value
		case "leader-heir":
			return subject.isHeir === predicate.value
		case "leader-councilor":
			return councilor({ scope: gate }) === predicate.value
		case "leader-level":
			return compare({ left: subject.level, cmp: predicate.cmp, right: predicate.value })
		default:
			return CONDITIONS.evaluate({ predicate, context: gate.context })
	}
}

function weight({ scope: gate, weight: spec }: WeightParams): number {
	let total = spec.base
	for (const modifier of spec.modifiers) {
		if (!holds({ scope: gate, predicate: modifier.when })) continue
		if (modifier.factor !== undefined) total *= modifier.factor
		if (modifier.add !== undefined) total += modifier.add
	}
	return total
}

function entriesOf({ scope: gate, group }: ResolveParams): ModifierEntry[] {
	const entries = [...group.fixed]
	for (const block of group.triggered) if (holds({ scope: gate, predicate: block.when })) entries.push(...block.modifiers)
	return entries
}

function resolve({ scope: gate, groups }: ResolveSetParams): ModifierSet {
	return TABLES.sumModifiers(groups.flatMap((group) => entriesOf({ scope: gate, group }))) as ModifierSet
}

export const LEADER_GATES = { scope, holds, weight, resolve }
