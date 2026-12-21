import { ACTOR_ROSTER } from "@/model/starreach/actors/roster"
import { CHOICE } from "@/model/starreach/ai/choice"
import type { EmpireStepParams } from "@/model/starreach/ai/traditions/types"
import { AI_FACTIONS } from "@/model/starreach/ai/factions"
import { AI_BUDGET } from "@/model/starreach/ai/budget"
import { COMMANDS } from "@/model/starreach/commands"
import { TRADITIONS } from "@/model/starreach/politics/traditions"
import { OFFERS } from "@/model/starreach/research/offers"
import type { StepParams } from "@/model/starreach/tick/registry/types"

function advance({ state, empire }: EmpireStepParams): boolean {
	if (AI_FACTIONS.saving({ state, empire })) return false
	if (!AI_BUDGET.affords({ state, empire, category: "traditions", cost: { unity: TRADITIONS.cost({ state, empire }) } })) return false
	const traditions = state.traditions[empire]!
	for (const id of traditions.trees) {
		const tree = TRADITIONS.treeRow({ id })
		const row = TRADITIONS.nextTradition({ state, empire, tree })
		if (row !== undefined) return AI_BUDGET.apply({ state, category: "traditions", command: { kind: "take-tradition", empire, tradition: row.id } }).accepted
	}
	const tree = CHOICE.best({ context: OFFERS.context({ state, empire }), options: TRADITIONS.availableTrees({ state, empire }) })
	return tree !== undefined && AI_BUDGET.apply({ state, category: "traditions", command: { kind: "adopt-tradition", empire, tree } }).accepted
}

function fillSlots({ state, empire }: EmpireStepParams): void {
	while (state.traditions[empire]!.perks.length < TRADITIONS.slots({ state, empire })) {
		const perk = CHOICE.best({ context: OFFERS.context({ state, empire }), options: TRADITIONS.availablePerks({ state, empire }) })
		if (perk === undefined || !COMMANDS.apply({ state, command: { kind: "take-ascension-perk", empire, perk } }).accepted) return
	}
}

function step({ state }: StepParams): void {
	for (let empire = 0; empire < state.traditions.length; empire++) {
		if (!ACTOR_ROSTER.runsAi({ state, empire })) continue
		while (advance({ state, empire })) continue
		fillSlots({ state, empire })
	}
}

export const AI_TRADITIONS = { step }
