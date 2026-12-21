import { ACTOR_ROSTER } from "@/model/starreach/actors/roster"
import { SUBJECT_PRESETS } from "@/model/starreach/diplomacy/subjects/presets"
import type { WarTermsRef } from "@/model/starreach/diplomacy/subjects/terms/types"
import { PROGRESSION } from "@/model/starreach/leaders/progression"
import { TABLES } from "@/model/starreach/tables"

const CONSTANTS = TABLES.subjects().constants[0]
const AWAKENED_ORDER = ["signatory", "thrall", "dominion", "satellite"] as const // war_goals/01_fallen_empire_war_goals.txt wg_ae_domination on_accept: xenophile, xenophobe, spiritualist, materialist
const POLICY_GROUP_FLAGS = ["oppressive-terms", "balanced-terms", "benevolent-terms"] as const // policies/00_policies.txt 2057-2260 subjugation_war_terms
const VARIANTS = {
	regular: { "oppressive-terms": "vassal-oppressive-ai", "balanced-terms": "vassal-balanced", "benevolent-terms": "vassal-benevolent" }, // war_goals/00_war_goals.txt wg_subjugation on_accept (AI overlord: preset_vassal_oppressive_ai)
	corporate: { "oppressive-terms": "subsidiary-oppressive", "balanced-terms": "subsidiary-balanced", "benevolent-terms": "subsidiary-benevolent" }, // war_goals/00_war_goals.txt wg_subjugation_corporate on_accept
}
const FALLBACK = { regular: "vassal", corporate: "subsidiary" } as const

function awakenedPreset({ state, overlord, subject }: WarTermsRef): string | null {
	return AWAKENED_ORDER.find((preset) => SUBJECT_PRESETS.eligible({ state, overlord, subject, preset })) ?? null
}

function ordinaryPreset({ state, overlord, subject }: WarTermsRef): string {
	const corporate = state.governments[overlord]!.authority === "corporate"
	if (!corporate && SUBJECT_PRESETS.techRatio({ state, overlord, subject }) < CONSTANTS.protectorateTechThreshold) return "protectorate"
	const kind = corporate ? "corporate" : "regular"
	const flags = state.policies[overlord]?.flags ?? []
	const flag = POLICY_GROUP_FLAGS.find((entry) => flags.includes(entry))
	return flag === undefined ? FALLBACK[kind] : VARIANTS[kind][flag]
}

function warPreset({ state, overlord, subject }: WarTermsRef): string | null {
	return ACTOR_ROSTER.kindOf({ state, empire: overlord }) === "awakened" ? awakenedPreset({ state, overlord, subject }) : ordinaryPreset({ state, overlord, subject })
}

function newlyUntil({ day }: { day: number }): number {
	return day + CONSTANTS.newlySubjugatedYears * PROGRESSION.DAYS_PER_YEAR
}

export const SUBJECT_TERMS = { warPreset, newlyUntil }
