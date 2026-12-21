import { AI_BUDGET } from "@/model/starreach/ai/budget"
import type { ColonyStepParams } from "@/model/starreach/ai/sectors/types"
import { COMMANDS } from "@/model/starreach/commands"
import { CONDITIONS } from "@/model/starreach/conditions"
import { TOXIFY } from "@/model/starreach/frontiers/toxify"
import { SECTOR_RECORDS } from "@/model/starreach/sectors/records"
import { COLONY_CONTEXT } from "@/model/starreach/sectors/context"
import { DECISIONS } from "@/model/starreach/sectors/decisions"
import type { DecisionRow } from "@/model/starreach/tables/types"
import { STABILITY } from "@/model/starreach/stability"
import type { StepParams } from "@/model/starreach/tick/registry/types"

const AI_DECISION_MIN_WEIGHT = 5

function wanted({ state, colony }: ColonyStepParams): DecisionRow[] {
	const context = COLONY_CONTEXT.of({ state, colony })
	const unstable = colony.stability.value < STABILITY.LOW_PLANET_STABILITY
	const active = new Set(SECTOR_RECORDS.ofColony({ state, colony: colony.id })?.modifiers.map((modifier) => modifier.id))
	const mayToxify = TOXIFY.aiMayStart({ state, colony })
	return DECISIONS.available({ state, colony })
		.filter((row) => mayToxify || !row.effect.some((effect) => effect.op === "start-situation" && effect.situation === TOXIFY.TYPE))
		.filter((row) => !row.effect.some((effect) => effect.op === "add-modifier" && active.has(effect.modifier)))
		.filter((row) => {
			if (unstable && DECISIONS.stabilizes({ row })) return true
			return CONDITIONS.weight({ weight: row.aiWeight, context }) >= AI_DECISION_MIN_WEIGHT
		})
}

function step({ state }: StepParams): void {
	for (const colony of state.colonies) {
		for (const row of wanted({ state, colony })) {
			const command = { kind: "enact-decision", empire: colony.empire, colony: colony.id, decision: row.id } as const
			const cost = DECISIONS.costOf({ state, colony, row })
			if (AI_BUDGET.affords({ state, empire: colony.empire, category: "decisions", cost }) && COMMANDS.validate({ state, command }).accepted) AI_BUDGET.apply({ state, command, category: "decisions" })
		}
	}
}

export const AI_SECTORS = { AI_DECISION_MIN_WEIGHT, step }
