import { ACTOR_ROSTER } from "@/model/starreach/actors/roster"
import type { EligibleRef, PairRef, PresetRef } from "@/model/starreach/diplomacy/subjects/presets/types"
import { TABLES } from "@/model/starreach/tables"
import type { SubjectPresetRow } from "@/model/starreach/tables/types"

const ROWS = new Map<string, SubjectPresetRow>(TABLES.subjects().presets.map((row) => [row.id, row]))
const FANATIC_PREFIX = "fanatic-"

function has({ preset }: PresetRef): boolean {
	return ROWS.has(preset)
}

function row({ preset }: PresetRef): SubjectPresetRow {
	const found = ROWS.get(preset)
	if (found === undefined) throw new Error(`no subject preset ${preset}`)
	return found
}

function ids(): string[] {
	return [...ROWS.keys()]
}

function techRatio({ state, overlord, subject }: PairRef): number {
	return state.techs[subject]!.length / Math.max(1, state.techs[overlord]!.length)
}

function overlordOpen({ state, overlord, entry }: PairRef & { entry: SubjectPresetRow }): boolean {
	const corporate = state.governments[overlord]!.authority === "corporate"
	const awakened = ACTOR_ROSTER.kindOf({ state, empire: overlord }) === "awakened"
	switch (entry.overlord) {
		case "regular":
			return !corporate && !awakened
		case "corporate":
			return corporate
		case "awakened": {
			const ethics = state.governments[overlord]!.ethics
			return awakened && (ethics.includes(entry.awakenedEthic) || ethics.includes(FANATIC_PREFIX + entry.awakenedEthic))
		}
		case "scripted":
			return false
	}
}

function eligible({ state, overlord, subject, preset }: EligibleRef): boolean {
	const entry = row({ preset })
	const ratio = techRatio({ state, overlord, subject })
	return overlordOpen({ state, overlord, subject, entry }) && ratio >= entry.techRatioMin && ratio < entry.techRatioMax
}

export const SUBJECT_PRESETS = { has, row, ids, techRatio, eligible }
