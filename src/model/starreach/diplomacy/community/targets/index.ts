import { ACTOR_ROSTER } from "@/model/starreach/actors/roster"
import { MEMBERSHIP } from "@/model/starreach/diplomacy/community/membership"
import { RELATIONS } from "@/model/starreach/diplomacy/relations"
import { OPINION } from "@/model/starreach/diplomacy/relations/opinion"
import type { CandidatesRef, CrisisTargetRef, TargetRef } from "@/model/starreach/diplomacy/community/targets/types"
import { TABLES } from "@/model/starreach/tables"
import { FLAGS } from "@/model/starreach/flags"
import { WAR_RECORDS } from "@/model/starreach/war/records"
import { OFFERS } from "@/model/starreach/research/offers"

const NO_TARGET = -1
const DECLARED_FLAG = "declared_crisis" // common/resolutions/01_resolutions_nemesis.txt:60
const PURISTS = "pompous-purists"
const CRISIS_PERKS = ["become-the-crisis", "cosmogenesis", "behemoths", "galactic-hyperthermia"]
const BELOW_NEUTRAL = TABLES.diplomacy().constants[0].opinionPoor

function inBreach({ state, empire }: { state: TargetRef["state"]; empire: number }): boolean {
	return OFFERS.context({ state, empire }).galactic.breaches.length > 0
}

function disliked({ state, proposer, target }: { state: TargetRef["state"]; proposer: number; target: number }): boolean {
	return OPINION.of({ state, holder: target, target: proposer }) < BELOW_NEUTRAL || RELATIONS.rivalsOf({ state, empire: proposer }).includes(target) || inBreach({ state, empire: target })
}

function eligibleCustodian({ state, empire }: { state: TargetRef["state"]; empire: number }): boolean {
	const held = OFFERS.context({ state, empire })
	return !held.validCivics.includes(PURISTS) && !held.ascensionPerks.some((perk) => CRISIS_PERKS.includes(perk))
}

function crisisTarget({ state, proposer, rule, target, kind }: CrisisTargetRef): boolean {
	const fallen = kind === "fallen" && state.actors.warInHeaven.status === "idle" // 01_resolutions_nemesis.txt:43-47 NOT war_in_heaven_ongoing
	if (kind !== "regular" && !(fallen || (kind === "fallen" && rule === "repeal-crisis"))) return false
	const declared = FLAGS.value({ state, empire: target, flag: DECLARED_FLAG }) > 0
	return rule === "repeal-crisis" ? declared : target !== proposer && !declared
}

function crusadeBarred({ state, target }: { state: TargetRef["state"]; target: number }): boolean {
	return MEMBERSHIP.homicidal({ state, empire: target }) || FLAGS.value({ state, empire: target, flag: "imperial_crusade_target" }) > 0 || FLAGS.value({ state, empire: target, flag: "empire_rebel" }) > 0
}

function valid({ state, proposer, rule, target }: TargetRef): boolean {
	const { community } = state
	if (rule === "none") return target === NO_TARGET
	if (target < 0 || target >= state.stockpiles.length) return false
	const kind = ACTOR_ROSTER.kindOf({ state, empire: target })
	if (rule === "declare-crisis" || rule === "repeal-crisis") return crisisTarget({ state, proposer, rule, target, kind })
	if (kind !== "regular") return false
	switch (rule) {
		case "immunity":
			return target === proposer && community.immune === NO_TARGET
		case "immunity-repeal":
			return target === community.immune
		case "denounce":
			return community.members.includes(target) && target !== proposer && target !== community.immune && disliked({ state, proposer, target })
		case "castigate":
			return target !== proposer && target !== community.immune && (!community.members.includes(target) || inBreach({ state, empire: target })) && disliked({ state, proposer, target })
		case "seat":
			return community.council.includes(target) && !community.permanent.includes(target) && community.emperor.empire !== target
		case "unseat":
			return community.permanent.includes(target) && community.emperor.empire !== target
		case "charter":
			return community.members.includes(target) && target !== community.emperor.empire && OFFERS.context({ state, empire: target }).authorityKind === "megacorp"
		case "revoke-charter":
			return community.emperor.charter === target && target !== NO_TARGET
		case "crusade":
			return !community.members.includes(target) && !crusadeBarred({ state, target }) && !WAR_RECORDS.between({ state, a: community.emperor.empire, b: target }).length
		case "nominate-custodian":
			return community.council.includes(target) && !MEMBERSHIP.isSubject({ state, empire: target }) && community.custodian.empire === NO_TARGET && eligibleCustodian({ state, empire: target })
		case "unseat-custodian":
			return target === community.custodian.empire && target !== NO_TARGET
	}
}

function candidates({ state, proposer, rule }: CandidatesRef): number[] {
	if (rule === "none") return [NO_TARGET]
	return Array.from(state.stockpiles.keys()).filter((empire) => valid({ state, proposer, rule, target: empire }))
}

export const TARGETS = { NO_TARGET, valid, candidates }
