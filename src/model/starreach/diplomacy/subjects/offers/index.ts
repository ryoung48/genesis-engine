import { COLONY } from "@/model/starreach/colonies"
import { ATTITUDES } from "@/model/starreach/diplomacy/attitudes"
import { RELATIONS } from "@/model/starreach/diplomacy/relations"
import { OPINION } from "@/model/starreach/diplomacy/relations/opinion"
import { LOYALTY } from "@/model/starreach/diplomacy/subjects/loyalty"
import type { Evaluation, OfferRef, PopsRef, TargetRef } from "@/model/starreach/diplomacy/subjects/offers/types"
import { SUBJECT_PRESETS } from "@/model/starreach/diplomacy/subjects/presets"
import { SUBJECT_RECORDS } from "@/model/starreach/diplomacy/subjects/records"
import type { SubjectRejection } from "@/model/starreach/diplomacy/subjects/types"
import { TABLES } from "@/model/starreach/tables"

const CONSTANTS = TABLES.subjects().constants[0]
const FANATIC_PREFIX = "fanatic-"

function problem({ state, overlord, target }: TargetRef): SubjectRejection | null {
	if (state.stockpiles[overlord] === undefined || state.stockpiles[target] === undefined) return "invalid-empire"
	if (overlord === target) return "same-empire"
	if (!RELATIONS.hasContact({ state, a: overlord, b: target })) return "no-contact"
	if (RELATIONS.atWar({ state, a: overlord, b: target })) return "at-war"
	if (RELATIONS.genocidal({ state, empire: overlord }) || RELATIONS.genocidal({ state, empire: target })) return "genocidal"
	if (SUBJECT_RECORDS.of({ state, subject: target }) !== undefined) return "already-subject"
	if (SUBJECT_RECORDS.of({ state, subject: overlord }) !== undefined) return "is-subject"
	return null
}

function pops({ state, empire }: PopsRef): number {
	return state.colonies.filter((colony) => colony.empire === empire).reduce((sum, colony) => sum + COLONY.totalPops({ groups: colony.groups }), 0)
}

function attitudeTerm({ state, overlord, target }: TargetRef): number {
	return ATTITUDES.term({
		state,
		holder: target,
		target: overlord,
		terms: {
			alliance: CONSTANTS.vassalizationAcceptanceAttitudeAlliance,
			coexist: CONSTANTS.vassalizationAcceptanceAttitudeCoexist,
			other: CONSTANTS.vassalizationAcceptanceOtherAttitude,
			attack: CONSTANTS.vassalizationAcceptanceAttitudeAttack,
		},
	})
}

function powerTerm({ state, overlord, target }: TargetRef): number {
	const ahead = LOYALTY.powerRatio({ state, overlord, subject: target }) - CONSTANTS.vassalizationAcceptancePowerDifferenceMin
	return Math.min(CONSTANTS.vassalizationAcceptancePowerDifferenceMax, Math.max(0, ahead * CONSTANTS.vassalizationAcceptancePowerDifferenceMult))
}

function protectorateTerm({ state, overlord, target }: TargetRef): number {
	const ahead = Math.max(0, state.techs[overlord]!.length - state.techs[target]!.length)
	return Math.min(CONSTANTS.vassalizationAcceptanceProtectorateMax, CONSTANTS.vassalizationAcceptanceProtectorateMult * ahead)
}

function ethicTerm({ state, target, preset }: OfferRef): number {
	const ethics = state.governments[target]!.ethics
	let total = 0
	for (const entry of SUBJECT_PRESETS.row({ preset }).ethicAcceptance) {
		if (ethics.includes(entry.ethic) || ethics.includes(FANATIC_PREFIX + entry.ethic)) total += entry.value
	}
	return total
}

function score({ state, overlord, target, preset }: OfferRef): number {
	const ref = { state, overlord, target }
	const protectorate = SUBJECT_PRESETS.row({ preset }).protectorate ? protectorateTerm(ref) : 0
	return (
		CONSTANTS.negotiateAgreementAcceptanceOpinionFactor * OPINION.of({ state, holder: target, target: overlord }) +
		attitudeTerm(ref) +
		powerTerm(ref) +
		protectorate +
		ethicTerm({ state, overlord, target, preset }) +
		CONSTANTS.vassalizationAcceptanceNumPops * pops({ state, empire: target }) +
		CONSTANTS.vassalizationAcceptanceDistanceMult * RELATIONS.borderRange({ state, a: overlord, b: target }) +
		(SUBJECT_RECORDS.ofOverlord({ state, overlord: target }).length > 0 ? CONSTANTS.vassalizationAcceptanceOverlord : 0)
	)
}

function evaluate({ state, overlord, target, preset }: OfferRef): Evaluation {
	const reason = problem({ state, overlord, target })
	if (reason !== null) return { reason, score: Number.NEGATIVE_INFINITY }
	if (!SUBJECT_PRESETS.has({ preset })) return { reason: "invalid-preset", score: Number.NEGATIVE_INFINITY }
	if (!SUBJECT_PRESETS.eligible({ state, overlord, subject: target, preset })) return { reason: "not-eligible", score: Number.NEGATIVE_INFINITY }
	const result = score({ state, overlord, target, preset })
	return { reason: result > 0 ? null : "refused", score: result }
}

export const SUBJECT_OFFERS = { evaluate, score }
