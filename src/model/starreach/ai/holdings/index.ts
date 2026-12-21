import { ACTOR_ROSTER } from "@/model/starreach/actors/roster"
import type { Choice, RecordParams } from "@/model/starreach/ai/holdings/types"
import { COMMANDS } from "@/model/starreach/commands"
import { HOLDINGS } from "@/model/starreach/diplomacy/subjects/holdings"
import { TABLES } from "@/model/starreach/tables"
import type { StepParams } from "@/model/starreach/tick/registry/types"

const MIN_WORTH = TABLES.subjects().constants[0].aiMinHoldingWorthToBuild

function choices({ state, record }: RecordParams): Choice[] {
	const found: Choice[] = []
	for (const colony of state.colonies) {
		if (colony.empire !== record.subject) continue
		for (const row of HOLDINGS.available({ state, record, colony: colony.id })) found.push({ colony: colony.id, row, worth: HOLDINGS.worth({ state, record, row }) })
	}
	return found
}

function best({ state, record }: RecordParams): Choice | undefined {
	const ranked = choices({ state, record }).filter((choice) => choice.worth > MIN_WORTH)
	return ranked.sort((a, b) => b.worth - a.worth || a.row.id.localeCompare(b.row.id) || a.colony - b.colony)[0]
}

function act({ state, record }: RecordParams): void {
	if (record.holdings.length >= HOLDINGS.limit({ record })) return
	const choice = best({ state, record })
	if (choice === undefined) return
	COMMANDS.apply({ state, command: { kind: "build-holding", empire: record.overlord, target: record.subject, colony: choice.colony, holding: choice.row.id } })
}

function step({ state }: StepParams): void {
	for (const record of [...state.subjects]) {
		if (ACTOR_ROSTER.runsAi({ state, empire: record.overlord })) act({ state, record })
	}
}

export const AI_HOLDINGS = { step }
