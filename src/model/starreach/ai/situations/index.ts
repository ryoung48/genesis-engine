import { SITUATION } from "@/model/starreach/situations"
import type { StepParams } from "@/model/starreach/tick/registry/types"

function step({ state }: StepParams): void {
	for (const situation of state.situations.active) {
		if (situation.flags.includes("locked")) continue
		const row = SITUATION.row({ type: situation.type })
		const scope = SITUATION.scopeOf({ state, situation })()
		const candidates = SITUATION.available({ row, context: scope }).filter((approach) => approach.id === situation.approach || SITUATION.affordable({ state, situation, approach: approach.id }))
		if (candidates.length === 0) continue
		const pick = SITUATION.pick({ candidates, stage: SITUATION.stageOf({ row, progress: situation.progress }), context: scope })
		if (pick.id !== situation.approach) SITUATION.choose({ state, situation, approach: pick.id })
	}
}

export const AI_SITUATIONS = { step }
