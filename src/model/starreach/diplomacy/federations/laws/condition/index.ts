import { CONDITIONS } from "@/model/starreach/conditions"
import { COHESION } from "@/model/starreach/diplomacy/federations/cohesion"
import type { ConditionRef, TestRef, View, WeightRef } from "@/model/starreach/diplomacy/federations/laws/condition/types"
import { LAW_RULES } from "@/model/starreach/diplomacy/federations/laws/rules"
import { FEDERATION_PERKS } from "@/model/starreach/diplomacy/federations/perks"
import { COMMUNITY_SCOPES } from "@/model/starreach/diplomacy/community/scopes"
import { SUBJECT_RECORDS } from "@/model/starreach/diplomacy/subjects/records"
import type { Comparator } from "@/model/starreach/tables/types"
import { WAR_RECORDS } from "@/model/starreach/war/records"

function compare(left: number, cmp: Comparator, right: number): boolean {
	if (cmp === "=") return left === right
	if (cmp === "<") return left < right
	if (cmp === ">") return left > right
	if (cmp === "<=") return left <= right
	if (cmp === ">=") return left >= right
	return left !== right
}

function newView(): View {
	return { context: null, power: new Map() }
}

function powerLevel({ ref, view, subject, category }: { ref: TestRef; view: View; subject: number; category: string }): number {
	const key = `${subject}:${ref.proposer}:${category}`
	const cached = view.power.get(key)
	if (cached !== undefined) return cached
	const { power } = COMMUNITY_SCOPES.relation({ state: ref.state, subject, other: ref.proposer })
	const level = category === "fleet" ? power.fleet : power.all
	view.power.set(key, level)
	return level
}

function test(ref: TestRef): boolean {
	const { state, federation, viewer, condition, view } = ref
	const next = (inner: TestRef["condition"]) => test({ ...ref, condition: inner })
	switch (condition.op) {
		case "const":
			return condition.value
		case "and":
			return condition.args.every(next)
		case "or":
			return condition.args.some(next)
		case "not":
			return !next(condition.arg)
		case "law":
			return LAW_RULES.has({ federation, law: condition.value })
		case "type":
			return federation.type === condition.value
		case "flag":
			return LAW_RULES.flagged({ federation, flag: condition.value, day: state.day })
		case "cohesion":
			return compare(federation.cohesion, condition.cmp, condition.value)
		case "cohesion-growth":
			return compare(COHESION.growth({ state, federation }), condition.cmp, condition.value)
		case "level":
			return compare(FEDERATION_PERKS.level({ federation }), condition.cmp, condition.value)
		case "subjects":
			return compare(SUBJECT_RECORDS.ofOverlord({ state, overlord: viewer }).length, condition.cmp, condition.value)
		case "leader":
			return (federation.president === viewer) === condition.value
		case "member-at-war":
			return federation.members.some((member) => WAR_RECORDS.warsOf({ state, empire: member }).length > 0) === condition.value
		case "power-vs-proposer":
			return compare(powerLevel({ ref, view, subject: viewer, category: condition.category }), condition.cmp, condition.level)
		case "any-member-power-vs-proposer":
			return federation.members.some((member) => compare(powerLevel({ ref, view, subject: member, category: condition.category }), condition.cmp, condition.level))
		case "empire":
			view.context ??= COMMUNITY_SCOPES.light({ state, empire: viewer })
			return CONDITIONS.evaluate({ predicate: condition.arg, context: view.context })
	}
}

function evaluate(ref: ConditionRef): boolean {
	return test({ ...ref, view: newView() })
}

function weight({ weight: row, ...subject }: WeightRef): number {
	const view = newView()
	let total = row.base
	for (const modifier of row.modifiers) if (test({ ...subject, condition: modifier.when, view })) total += modifier.add
	return total
}

export const LAW_CONDITION = { evaluate, weight }
