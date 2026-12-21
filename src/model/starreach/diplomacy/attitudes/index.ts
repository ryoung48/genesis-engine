import { ACTOR_ROSTER } from "@/model/starreach/actors/roster"
import { DIPLOMATIC_WEIGHT } from "@/model/starreach/diplomacy/community/weight"
import type { AttitudeId, AttitudeRef, BehaviourRef, TermRef, WarmthRef } from "@/model/starreach/diplomacy/attitudes/types"
import { RELATIONS } from "@/model/starreach/diplomacy/relations"
import { OPINION } from "@/model/starreach/diplomacy/relations/opinion"
import { SUBJECT_RECORDS } from "@/model/starreach/diplomacy/subjects/records"
import { TABLES } from "@/model/starreach/tables"
import type { AttitudeRow } from "@/model/starreach/tables/types"

const TABLE = TABLES.diplomacy()
const CONSTANTS = TABLE.constants[0]
const ROWS = new Map<string, AttitudeRow>(TABLE.attitudes.map((row) => [row.id, row]))
const FALLEN = new Map(TABLE.fallenAttitudes.map((row) => [row.personality, row]))

function economyRatio({ state, holder, target }: AttitudeRef): number {
	const mine = DIPLOMATIC_WEIGHT.economic({ state, empire: holder })
	const theirs = DIPLOMATIC_WEIGHT.economic({ state, empire: target })
	return (mine + 1) / (theirs + 1)
}

function subjectAttitude({ state, holder, target }: AttitudeRef): AttitudeId | null {
	if (SUBJECT_RECORDS.overlordOf({ state, subject: target }) === holder) return "overlord"
	const record = SUBJECT_RECORDS.of({ state, subject: holder })
	if (record === undefined || record.overlord !== target) return null
	return record.loyalty > 0 ? "loyal" : "disloyal"
}

function fallenAttitude({ state, holder, target }: AttitudeRef): AttitudeId | null {
	const personality = state.relations.personalities[holder]!
	const row = FALLEN.get(personality)
	if (row === undefined) return null
	const closed = RELATIONS.holds({ state, kind: "closed-borders", from: holder, to: target })
	const open = !closed && OPINION.of({ state, holder, target }) >= row.minOpinion
	return (open ? row.open : row.closed) as AttitudeId
}

function warmth({ state, holder, target, opinion, adjacent }: WarmthRef): AttitudeId {
	if (ACTOR_ROSTER.kindOf({ state, empire: target }) === "regular" && economyRatio({ state, holder, target }) >= CONSTANTS.attitudeProtectiveEconomyRatio) return "protective"
	if (opinion >= CONSTANTS.attitudeFriendlyOpinion || (adjacent && opinion >= CONSTANTS.attitudeFriendlyNeighborOpinion)) return "friendly"
	return "cordial"
}

function of({ state, holder, target }: AttitudeRef): AttitudeId {
	const fallen = fallenAttitude({ state, holder, target })
	if (fallen !== null) return fallen
	const subject = subjectAttitude({ state, holder, target })
	if (subject !== null) return subject
	const opinion = OPINION.of({ state, holder, target })
	const range = RELATIONS.borderRange({ state, a: holder, b: target })
	const adjacent = range === 0
	if (RELATIONS.holds({ state, kind: "rival", from: holder, to: target })) return adjacent ? "hostile" : "rival"
	if (RELATIONS.holds({ state, kind: "rival", from: target, to: holder }) && opinion < CONSTANTS.attitudeCordialOpinion) return "unfriendly"
	if (adjacent && opinion <= CONSTANTS.attitudeHostileOpinion) return "hostile"
	if (opinion <= CONSTANTS.attitudeUnfriendlyOpinion) return "unfriendly"
	if (opinion >= CONSTANTS.attitudeCordialOpinion) return warmth({ state, holder, target, opinion, adjacent })
	if (range <= CONSTANTS.attitudeWaryRange) return opinion >= CONSTANTS.attitudeReceptiveOpinion ? "receptive" : "wary"
	return "neutral"
}

function behaves({ state, holder, target, behaviour }: BehaviourRef): boolean {
	return ROWS.get(of({ state, holder, target }))?.behaviours.includes(behaviour) ?? false
}

function term({ state, holder, target, terms }: TermRef): number {
	if (behaves({ state, holder, target, behaviour: "attack" })) return terms.attack
	if (behaves({ state, holder, target, behaviour: "alliance" })) return terms.alliance
	if (behaves({ state, holder, target, behaviour: "coexist" })) return terms.coexist
	return terms.other
}

export const ATTITUDES = { of, behaves, term }
