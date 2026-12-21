import { ACTOR_ROSTER } from "@/model/starreach/actors/roster"
import type { EmpireStepParams } from "@/model/starreach/ai/ascension/types"
import { AI_BUDGET } from "@/model/starreach/ai/budget"
import { ASCENSION } from "@/model/starreach/politics/ascension"
import { TRADITIONS } from "@/model/starreach/politics/traditions"
import { SECTOR_RECORDS } from "@/model/starreach/sectors/records"
import { TABLES } from "@/model/starreach/tables"
import type { StepParams } from "@/model/starreach/tick/registry/types"

const ALLOWED_SPENDING = TABLES.traditions().constants[0].planetaryAscensionAllowedSpending

function ascend({ state, empire }: EmpireStepParams): boolean {
	const colony = SECTOR_RECORDS.coreOf({ state, empire })?.capital
	if (colony === undefined || ASCENSION.cap({ state, empire }) === 0) return false
	const unity = ASCENSION.cost({ state, empire })
	if (unity > ALLOWED_SPENDING * TRADITIONS.cost({ state, empire })) return false
	if (!AI_BUDGET.affords({ state, empire, category: "traditions", cost: { unity } })) return false
	return AI_BUDGET.apply({ state, category: "traditions", command: { kind: "ascend-colony", empire, colony } }).accepted
}

function step({ state }: StepParams): void {
	for (let empire = 0; empire < state.traditions.length; empire++) {
		if (!ACTOR_ROSTER.runsAi({ state, empire })) continue
		while (ascend({ state, empire })) continue
	}
}

export const AI_ASCENSION = { step }
