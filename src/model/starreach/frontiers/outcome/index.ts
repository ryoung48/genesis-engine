import { EVENT_ROLLS } from "@/model/starreach/events/rolls"
import { EVENT_TEMPLATES } from "@/model/starreach/events/templates"
import { FRONTIERS } from "@/model/starreach/frontiers"
import type { OutcomeParams } from "@/model/starreach/frontiers/outcome/types"
import { STORY_EFFECTS } from "@/model/starreach/story-effects"

function resolved({ state, chain }: OutcomeParams): void {
	if (
		chain.kind !== "anomaly" ||
		chain.empire < 0 ||
		chain.body < 0 ||
		!EVENT_TEMPLATES.lastStep({ chain })
	)
		return
	const category = FRONTIERS.category(
		state.worlds.systems.specialOps[chain.body]?.anomaly ?? "",
	)
	if (category === undefined) return
	STORY_EFFECTS.apply({
		state,
		empire: chain.empire,
		ops: category.ops,
		where: { system: chain.system, body: chain.body },
		rng: EVENT_ROLLS.rng({ state, key: `frontiers:${chain.id}` }),
	})
}

export const FRONTIER_OUTCOME = { resolved }
