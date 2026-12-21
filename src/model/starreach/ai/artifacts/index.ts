import { ACTOR_ROSTER } from "@/model/starreach/actors/roster"
import { ARTIFACT } from "@/model/starreach/artifacts"
import { CHOICE } from "@/model/starreach/ai/choice"
import type { EligibleParams, EmpireStepParams } from "@/model/starreach/ai/artifacts/types"
import { COMMANDS } from "@/model/starreach/commands"
import type { ResourceId } from "@/model/starreach/economy/types"
import { OFFERS } from "@/model/starreach/research/offers"
import type { StepParams } from "@/model/starreach/tick/registry/types"

function eligible({ state, empire, row }: EligibleParams): boolean {
	const stock = state.stockpiles[empire]!.resources
	const artifacts = stock["minor-artifacts"]
	return artifacts >= Math.max(row.cost, row.aiMinStock) && row.aiCeilings.every((ceiling) => stock[ceiling.resource as ResourceId] <= ceiling.amount)
}

function act({ state, empire }: EmpireStepParams): boolean {
	const options = ARTIFACT.available({ state, empire }).filter((row) => eligible({ state, empire, row }))
	const action = CHOICE.best({ context: OFFERS.context({ state, empire }), options })
	return action !== undefined && COMMANDS.apply({ state, command: { kind: "artifact-action", empire, action } }).accepted
}

function step({ state }: StepParams): void {
	for (let empire = 0; empire < state.artifacts.length; empire++) {
		if (!ACTOR_ROSTER.runsAi({ state, empire })) continue
		while (act({ state, empire })) continue
	}
}

export const AI_ARTIFACTS = { step }
