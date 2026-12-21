import type { ShortageRef } from "@/model/starreach/ai/shortages/types"
import { COMMANDS } from "@/model/starreach/commands"
import { SHORTAGES } from "@/model/starreach/shortages"
import { SITUATION } from "@/model/starreach/situations"
import type { SituationApproachRow } from "@/model/starreach/tables/types"
import type { StepParams } from "@/model/starreach/tick/registry/types"

function best({ state, shortage }: ShortageRef): SituationApproachRow {
	return SITUATION.best({ candidates: SHORTAGES.available({ state, shortage }), stage: SHORTAGES.stageOf({ shortage }) })
}

function step({ state }: StepParams): void {
	for (const shortage of state.shortages.active) {
		const row = best({ state, shortage })
		if (row.id !== shortage.approach) COMMANDS.apply({ state, command: { kind: "set-shortage-approach", empire: shortage.empire, resource: shortage.resource, approach: row.id } })
	}
}

export const AI_SHORTAGES = { step }
