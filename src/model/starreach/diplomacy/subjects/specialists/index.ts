import type { SpecialistRef, SpeedRef } from "@/model/starreach/diplomacy/subjects/specialists/types"
import type { RecordRef, SubjectOnlyRef } from "@/model/starreach/diplomacy/subjects/types"
import { TABLES } from "@/model/starreach/tables"
import type { ModifierEntry, SpecialistRow } from "@/model/starreach/tables/types"
import type { StepParams } from "@/model/starreach/tick/registry/types"

const TABLE = TABLES.subjects()
const CONSTANTS = TABLE.constants[0]
const ROWS = new Map<string, SpecialistRow>(TABLE.specialists.map((row) => [row.id, row]))
const FANATIC_PREFIX = "fanatic-"

function row({ specialist }: SpecialistRef): SpecialistRow {
	const found = ROWS.get(specialist)
	if (found === undefined) throw new Error(`no specialist type ${specialist}`)
	return found
}

function speed({ state, subject, specialist }: SpeedRef): number {
	const ethics = state.governments[subject]!.ethics
	const entry = row({ specialist })
	if (ethics.includes(FANATIC_PREFIX + entry.preferredEthic)) return CONSTANTS.subjectTypeConversionMatchesFanaticPreferredEthicSpeedFactor
	if (ethics.includes(entry.preferredEthic)) return CONSTANTS.subjectTypeConversionMatchesPreferredEthicSpeedFactor
	if (ethics.includes(FANATIC_PREFIX + entry.opposedEthic)) return CONSTANTS.subjectTypeConversionFanaticOppositeEthicSpeedFactor
	if (ethics.includes(entry.opposedEthic)) return CONSTANTS.subjectTypeConversionOppositeEthicSpeedFactor
	return CONSTANTS.subjectTypeConversionNoPreferredEthicSpeedFactor
}

function convert({ state, record }: RecordRef): void {
	const entry = row({ specialist: record.specialist })
	record.conversion += speed({ state, subject: record.subject, specialist: record.specialist })
	const stock = state.stockpiles[record.overlord]!
	stock.resources.influence = Math.max(0, stock.resources.influence - CONSTANTS.conversionUpkeepInfluence)
	if (record.conversion >= entry.conversionMonths) record.level = 1
}

function train({ record }: SubjectOnlyRef): void {
	const levels = row({ specialist: record.specialist }).levels
	record.experience += CONSTANTS.subjectXpLoyaltyMultiplier * Math.max(0, record.loyalty)
	while (record.level < levels.length && record.experience >= levels[record.level - 1]!.experienceNeeded) record.level += 1
}

function month({ state }: StepParams): void {
	for (const record of state.subjects) {
		if (record.specialist === "") continue
		if (record.level === 0) convert({ state, record })
		else train({ record })
	}
}

function subjectEffects({ record }: SubjectOnlyRef): ModifierEntry[] {
	if (record.specialist === "" || record.level === 0) return []
	const levels = row({ specialist: record.specialist }).levels.slice(0, record.level)
	return [...levels[record.level - 1]!.mainModifiers, ...levels.flatMap((level) => level.extraModifiers)]
}

function overlordEffects({ record }: SubjectOnlyRef): ModifierEntry[] {
	if (record.specialist === "" || record.level === 0) return []
	return row({ specialist: record.specialist }).levels.slice(0, record.level).flatMap((level) => level.overlordModifiers)
}

export const SPECIALISTS = { row, speed, month, subjectEffects, overlordEffects }
