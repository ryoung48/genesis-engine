import { ACTOR_ROSTER } from "@/model/starreach/actors/roster"
import { COMMANDS } from "@/model/starreach/commands"
import { DESIGNER } from "@/model/starreach/designs"
import type { StepParams } from "@/model/starreach/tick/registry/types"

function step({ state }: StepParams): void {
	for (let empire = 0; empire < state.designs.length; empire++) {
		if (!ACTOR_ROSTER.runsAi({ state, empire })) continue
		if (ACTOR_ROSTER.isActor({ state, empire })) continue
		if (DESIGNER.stale({ state, empire })) COMMANDS.apply({ state, command: { kind: "design-ships", empire } })
	}
}

export const AI_DESIGNS = { step }
