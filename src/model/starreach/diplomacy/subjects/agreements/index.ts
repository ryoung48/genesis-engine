import type { ApplyRef, ChangeRef, CostRef, DayRef } from "@/model/starreach/diplomacy/subjects/agreements/types"
import { HOLDINGS } from "@/model/starreach/diplomacy/subjects/holdings"
import { LOYALTY } from "@/model/starreach/diplomacy/subjects/loyalty"
import { SUBJECT_OFFERS } from "@/model/starreach/diplomacy/subjects/offers"
import { SUBJECT_PRESETS } from "@/model/starreach/diplomacy/subjects/presets"
import { SUBJECT_RECORDS } from "@/model/starreach/diplomacy/subjects/records"
import type { SubjectResult } from "@/model/starreach/diplomacy/subjects/types"
import { PROGRESSION } from "@/model/starreach/leaders/progression"
import { TABLES } from "@/model/starreach/tables"

const CONSTANTS = TABLES.subjects().constants[0]
const DAYS_PER_MONTH = PROGRESSION.DAYS_PER_YEAR / 12

function shift({ from, to }: CostRef): number {
	const before = new Map(from.terms.map((entry) => [entry.term, entry.value]))
	return to.terms.filter((entry) => before.get(entry.term) !== entry.value).reduce((sum, entry) => sum + entry.loyalty, 0)
}

function cost({ from, to }: CostRef): number {
	return CONSTANTS.agreementProposeInfluenceCost + Math.abs(shift({ from, to })) * CONSTANTS.agreementLoyaltyDeltaMult
}

function cooldownEnd({ day }: DayRef): number {
	return day + CONSTANTS.agreementChangeCooldownMonths * DAYS_PER_MONTH
}

function validate({ state, overlord, subject, preset }: ChangeRef): SubjectResult {
	const record = SUBJECT_RECORDS.of({ state, subject })
	if (record === undefined || record.overlord !== overlord) return { accepted: false, reason: "not-subject" }
	if (!SUBJECT_PRESETS.has({ preset })) return { accepted: false, reason: "invalid-preset" }
	if (preset === record.preset) return { accepted: false, reason: "same-preset" }
	if (state.day < record.changed) return { accepted: false, reason: "cooldown" }
	if (!SUBJECT_PRESETS.eligible({ state, overlord, subject, preset })) return { accepted: false, reason: "not-eligible" }
	const price = cost({ from: SUBJECT_PRESETS.row({ preset: record.preset }), to: SUBJECT_PRESETS.row({ preset }) })
	if (state.stockpiles[overlord]!.resources.influence < price) return { accepted: false, reason: "unaffordable" }
	return SUBJECT_OFFERS.score({ state, overlord, target: subject, preset }) > 0 ? { accepted: true } : { accepted: false, reason: "refused" }
}

function swap({ state, record, to }: ApplyRef): void {
	const from = SUBJECT_PRESETS.row({ preset: record.preset })
	state.stockpiles[record.overlord]!.resources.influence -= cost({ from, to })
	record.loyalty = LOYALTY.clamp(record.loyalty + shift({ from, to }))
	if (to.specialist !== from.specialist) {
		record.specialist = to.specialist
		record.conversion = 0
		record.experience = 0
		record.level = 0
	}
	record.preset = to.id
	record.changed = cooldownEnd({ day: state.day })
	HOLDINGS.trim({ record })
}

function apply({ state, subject, preset }: Pick<ChangeRef, "state" | "subject" | "preset">): void {
	swap({ state, record: SUBJECT_RECORDS.of({ state, subject })!, to: SUBJECT_PRESETS.row({ preset }) })
}

export const SUBJECT_AGREEMENTS = { shift, cost, cooldownEnd, validate, apply }
