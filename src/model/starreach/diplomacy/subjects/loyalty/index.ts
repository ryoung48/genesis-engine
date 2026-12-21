import { EVOPRED } from "@/model/starreach/evolutionary-predators" // M36
import { OPINION } from "@/model/starreach/diplomacy/relations/opinion"
import { HOLDINGS } from "@/model/starreach/diplomacy/subjects/holdings"
import { SUBJECT_PRESETS } from "@/model/starreach/diplomacy/subjects/presets"
import type { BandRef, OpinionBandRef, RatioBandRef } from "@/model/starreach/diplomacy/subjects/loyalty/types"
import type { RecordRef } from "@/model/starreach/diplomacy/subjects/types"
import { TABLES } from "@/model/starreach/tables"
import type { StepParams } from "@/model/starreach/tick/registry/types"

const TABLE = TABLES.subjects()
const CONSTANTS = TABLE.constants[0]
const DIPLOMACY = TABLES.diplomacy().constants[0]

function clamp(value: number): number {
	return Math.min(CONSTANTS.subjectLoyaltyMax, Math.max(CONSTANTS.subjectLoyaltyMin, value))
}

function relationBand({ opinion }: OpinionBandRef): number {
	const edges = [DIPLOMACY.opinionTerrible, DIPLOMACY.opinionPoor, DIPLOMACY.opinionGood, DIPLOMACY.opinionExcellent]
	return edges.filter((edge, index) => (index < 2 ? opinion > edge : opinion >= edge)).length
}

function powerBand({ ratio }: RatioBandRef): number {
	return CONSTANTS.powerBandEdges.filter((edge) => ratio >= edge).length
}

function powerRatio({ state, overlord, subject }: BandRef): number {
	return (state.relations.strength[overlord]! + 1) / (state.relations.strength[subject]! + 1)
}

function initial({ state, overlord, subject }: BandRef): number {
	const relation = relationBand({ opinion: OPINION.of({ state, holder: subject, target: overlord }) })
	const power = powerBand({ ratio: powerRatio({ state, overlord, subject }) })
	return clamp(
		CONSTANTS.subjectLoyaltyRelationFactor * relation -
			CONSTANTS.subjectLoyaltyRelationSubtract +
			CONSTANTS.subjectLoyaltyRelativePowerFactor * power -
			CONSTANTS.subjectLoyaltyRelativePowerSubtract,
	)
}

function monthlyChange({ state, record }: RecordRef): number {
	const opinion = OPINION.of({ state, holder: record.subject, target: record.overlord })
	const integration = record.integrating ? CONSTANTS.subjectMonthlyLoyaltyIntegration : 0
	return CONSTANTS.subjectMonthlyLoyaltyOpinionMultiplier * opinion + SUBJECT_PRESETS.row({ preset: record.preset }).monthlyLoyalty + integration + HOLDINGS.loyalty({ state, record }) + EVOPRED.titheMonthly({ record }) + (state.day < record.newly ? CONSTANTS.newlySubjugatedMonthlyLoyalty : 0) // M34
}

function month({ state }: StepParams): void {
	for (const record of state.subjects) record.loyalty = clamp(record.loyalty + monthlyChange({ state, record }))
}

function independenceReady({ state, record }: RecordRef): boolean {
	if (record.loyalty >= 0) return false
	return 1 / powerRatio({ state, overlord: record.overlord, subject: record.subject }) >= CONSTANTS.independencePowerRatio
}

export const LOYALTY = { clamp, relationBand, powerBand, powerRatio, initial, monthlyChange, month, independenceReady }
