import { ACTOR_ROSTER } from "@/model/starreach/actors/roster"
import { AI_BUDGET } from "@/model/starreach/ai/budget"
import { CHOICE } from "@/model/starreach/ai/choice"
import type { EmpireParams, RowParams } from "@/model/starreach/ai/edicts/types"
import { PROGRESSION } from "@/model/starreach/leaders/progression"
import { EDICTS } from "@/model/starreach/politics/edicts"
import { TRADITIONS } from "@/model/starreach/politics/traditions"
import { OFFERS } from "@/model/starreach/research/offers"
import { TABLES } from "@/model/starreach/tables"
import type { StepParams } from "@/model/starreach/tick/registry/types"

const TRADITIONS_FOR_EDICTS = TABLES.edicts().constants[0].numTraditionsForEdicts
const MONTHS_PER_QUARTER = 3
const DAYS_PER_MONTH = PROGRESSION.DAYS_PER_YEAR / 12

function decisionMonth({ state }: StepParams): boolean {
	return Math.floor((state.day % PROGRESSION.DAYS_PER_YEAR) / DAYS_PER_MONTH) % MONTHS_PER_QUARTER === 0
}

function choosable({ state, empire, row }: RowParams): boolean {
	if (!EDICTS.affordable({ state, empire, row })) return false
	const fits = EDICTS.covered({ state, empire, row })
	if (fits && Object.keys(row.cost).every((resource) => resource === "unity")) return true
	if (!fits && TRADITIONS.count({ state, empire }) < TRADITIONS_FOR_EDICTS) return false
	return AI_BUDGET.affords({ state, empire, category: "edicts", cost: EDICTS.cost({ state, empire, row }) })
}

function enact({ state, empire }: EmpireParams): void {
	const options = EDICTS.enactable({ state, empire }).filter((row) => choosable({ state, empire, row }))
	const edict = CHOICE.best({ context: OFFERS.context({ state, empire }), options })
	if (edict !== undefined) AI_BUDGET.apply({ state, category: "edicts", command: { kind: "enact-edict", empire, edict } })
}

function step({ state }: StepParams): void {
	if (!decisionMonth({ state })) return
	for (let empire = 0; empire < state.edicts.length; empire++) {
		if (!ACTOR_ROSTER.runsAi({ state, empire })) continue
		enact({ state, empire })
	}
}

export const AI_EDICTS = { step }
