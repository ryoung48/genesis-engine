import { ACTOR_ROSTER } from "@/model/starreach/actors/roster"
import { CHOICE } from "@/model/starreach/ai/choice"
import type { EmpireStepParams } from "@/model/starreach/ai/relics/types"
import { COMMANDS } from "@/model/starreach/commands"
import { RELIC } from "@/model/starreach/relics"
import { OFFERS } from "@/model/starreach/research/offers"
import type { StepParams } from "@/model/starreach/tick/registry/types"

function activate({ state, empire }: EmpireStepParams): void {
	const unity = state.stockpiles[empire]!.resources.unity
	const options = RELIC.activatable({ state, empire }).filter((row) => unity >= (row.costs.unity ?? 0) && RELIC.affordable({ state, empire, row }))
	const relic = CHOICE.best({ context: OFFERS.context({ state, empire }), options })
	if (relic !== undefined) COMMANDS.apply({ state, command: { kind: "activate-relic", empire, relic } })
}

function step({ state }: StepParams): void {
	for (let empire = 0; empire < state.relics.holdings.length; empire++) {
		if (ACTOR_ROSTER.runsAi({ state, empire })) activate({ state, empire })
	}
}

export const AI_RELICS = { step }
