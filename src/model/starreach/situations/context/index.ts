import type { SituationContext } from "@/model/starreach/conditions/types"
import type { ContextQuery } from "@/model/starreach/situations/context/types"
import { COLONY_CONTEXT } from "@/model/starreach/sectors/context"

function of({ state, situation, scope, empire, stage }: ContextQuery): SituationContext {
	const colony = scope === "colony" ? state.colonies[situation.target] : undefined
	return {
		kind: "situation",
		scope: colony === undefined ? empire : COLONY_CONTEXT.of({ state, colony }),
		flags: situation.flags,
		approach: situation.approach,
		stage,
		progress: situation.progress,
		types: state.situations.active.filter((entry) => entry.empire === situation.empire).map((entry) => entry.type),
	}
}

export const SITUATION_CONTEXT = { of }
