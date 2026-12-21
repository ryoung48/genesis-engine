import { COHESION } from "@/model/starreach/diplomacy/federations/cohesion"
import { LAW_CONDITION } from "@/model/starreach/diplomacy/federations/laws/condition"
import { LAW_RULES } from "@/model/starreach/diplomacy/federations/laws/rules"
import type { AvailableRef, CategoryRef, EffectRef, EffectsRef, EnactRef, LawContext, LawRejection, WeighRef } from "@/model/starreach/diplomacy/federations/laws/types"
import { TABLES } from "@/model/starreach/tables"

const TABLE = TABLES.federations()
const CONSTANTS = TABLE.constants[0]
const PERMANENT = -1

function holds({ state, federation, condition }: LawContext & { condition: EffectRef["effect"]["when"] }): boolean {
	return LAW_CONDITION.evaluate({ state, federation, viewer: federation.president, proposer: federation.president, condition })
}

function apply({ state, federation, effect }: EffectRef): void {
	if (!holds({ state, federation, condition: effect.when })) return
	switch (effect.kind) {
		case "cohesion":
			COHESION.add({ federation, amount: effect.value })
			return
		case "law":
			enact({ state, federation, law: effect.value })
			return
		case "succession-type":
		case "succession-term":
			federation.rules[effect.kind] = effect.value
			return
		case "setting":
			federation.rules[`setting:${effect.name}`] = effect.value ? "yes" : "no"
			return
		case "vote":
			federation.rules[`vote:${effect.action}`] = effect.value
			return
		case "cooldown":
			federation.cooldowns[effect.category] = state.day + effect.days
			return
		case "clear-cooldown":
			delete federation.cooldowns[effect.category]
			return
		case "flag":
			if (effect.on) federation.flags[effect.name] = effect.days === null ? PERMANENT : state.day + effect.days
			else delete federation.flags[effect.name]
			return
		case "event":
			return
	}
}

function applyAll({ state, federation, effects }: EffectsRef): void {
	for (const effect of effects) apply({ state, federation, effect })
}

function enact({ state, federation, law }: EnactRef): void {
	const row = LAW_RULES.row({ id: law })
	federation.laws[row.category] = law
	applyAll({ state, federation, effects: row.enact })
}

function setUp({ state, federation }: LawContext): void {
	const type = TABLE.types.find((row) => row.id === federation.type)
	if (type === undefined) throw new Error(`no federation type ${federation.type}`)
	applyAll({ state, federation, effects: type.create })
}

function cooling({ state, federation, category }: CategoryRef): boolean {
	return (federation.cooldowns[category] ?? 0) > state.day
}

function required({ state, federation, law, proposer }: AvailableRef): number {
	const { requires } = LAW_RULES.row({ id: law })
	return LAW_CONDITION.weight({ state, federation, viewer: proposer, proposer, weight: requires })
}

function rejection({ state, federation, law, proposer }: AvailableRef): LawRejection | null {
	if (!LAW_RULES.exists({ id: law })) return "unknown-law"
	if (LAW_RULES.has({ federation, law })) return "law-held"
	const row = LAW_RULES.row({ id: law })
	const subject = { state, federation, viewer: proposer, proposer }
	if (!LAW_CONDITION.evaluate({ ...subject, condition: row.potential })) return "law-not-available"
	if (!LAW_CONDITION.evaluate({ ...subject, condition: row.allow })) return "law-not-available"
	if (cooling({ state, federation, category: row.category })) return "law-not-available"
	if (LAW_RULES.centralization({ federation }) < required({ state, federation, law, proposer })) return "law-not-available"
	if ((federation.blocked[law] ?? 0) > state.day) return "law-blocked"
	return null
}

function candidates({ state, federation, proposer }: LawContext & { proposer: number }): string[] {
	return TABLE.laws.filter((row) => rejection({ state, federation, law: row.id, proposer }) === null).map((row) => row.id)
}

function support({ state, federation, law, viewer, proposer }: WeighRef): number {
	const { weight } = LAW_RULES.row({ id: law })
	return LAW_CONDITION.weight({ state, federation, viewer, proposer, weight }) + federation.cohesion * CONSTANTS.federationWeightCohesionFactor
}

export const LAWS = { enact, setUp, rejection, candidates, support, cooling }
