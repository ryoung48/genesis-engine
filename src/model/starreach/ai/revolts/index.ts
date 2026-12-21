import type { RevoltRef, WeightRef } from "@/model/starreach/ai/revolts/types"
import { COMMANDS } from "@/model/starreach/commands"
import { GOVERNMENT } from "@/model/starreach/government"
import { REVOLTS } from "@/model/starreach/revolts"
import { TABLES } from "@/model/starreach/tables"
import type { StepParams } from "@/model/starreach/tick/registry/types"

const TABLE = TABLES.unrest()
const SOLDIER_POP_THRESHOLD = 300
const POPS_PER_JOB = TABLES.economy().constants[0].popsPerJob
const FREE_AMENITIES_THRESHOLD = -5

function firm({ state, revolt }: RevoltRef): boolean {
	const government = state.governments[revolt.empire]!
	const points = GOVERNMENT.ethicPoints({ government })
	return points["martial"] !== undefined || government.authority === "autocrat" || government.authority === "machine-mind" || state.species[revolt.empire]?.archetype === "machine"
}

function soldiers({ state, revolt }: RevoltRef): number {
	return state.colonies[revolt.colony]!.report.filled.soldier * POPS_PER_JOB
}

function insistent({ state, revolt }: RevoltRef): boolean {
	const stability = state.colonies[revolt.colony]!.stability
	return revolt.approach === "distribute-amenities" || stability.amenities - stability.use < FREE_AMENITIES_THRESHOLD
}

function weight({ state, revolt, row }: WeightRef): number {
	if (row.id === "do-nothing") return row.aiWeight
	if (!REVOLTS.affordable({ state, empire: revolt.empire, approach: row.id })) return 0
	if (row.id === "distribute-amenities") return row.aiWeight * (insistent({ state, revolt }) ? row.aiFactors[0]! : 1)
	return row.aiWeight * (firm({ state, revolt }) ? row.aiFactors[0]! : 1) * (soldiers({ state, revolt }) > SOLDIER_POP_THRESHOLD ? row.aiFactors[1]! : 1)
}

function step({ state }: StepParams): void {
	for (const revolt of state.revolts.active) {
		const scored = TABLE.approaches.map((row) => ({ id: row.id, weight: weight({ state, revolt, row }) }))
		const best = scored.reduce((top, entry) => (entry.weight > top.weight ? entry : top))
		if (best.id !== revolt.approach) COMMANDS.apply({ state, command: { kind: "set-revolt-approach", empire: revolt.empire, colony: revolt.colony, approach: best.id } })
	}
}

export const AI_REVOLTS = { step }
