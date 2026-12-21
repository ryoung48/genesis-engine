import type { ExtendParams } from "@/model/starreach/ai/survey/types"
import { COMBAT } from "@/model/starreach/combat"
import { COMMANDS } from "@/model/starreach/commands"
import { FLEETS } from "@/model/starreach/fleets"
import { KNOWLEDGE } from "@/model/starreach/knowledge"
import type { StepParams } from "@/model/starreach/tick/registry/types"

function extend({ state, fleet }: ExtendParams): void {
	const { empire } = fleet
	if (
		!KNOWLEDGE.scientist({ state, fleet }) ||
		KNOWLEDGE.assignment({ state, fleet })
	)
		return
	const closed = COMBAT.hostileSystems({ state, empire })
	if (
		fleet.holding &&
		!closed.has(fleet.system) &&
		!KNOWLEDGE.isSurveyed({ state, empire, system: fleet.system })
	)
		return
	if (
		fleet.route.length &&
		!fleet.route.some((step) => closed.has(step.system))
	)
		return
	const exclude = [fleet.system]
	for (const mate of FLEETS.ofRole({ state, empire, role: "survey" })) {
		if (mate === fleet || !KNOWLEDGE.scientist({ state, fleet: mate })) continue
		if (mate.holding) exclude.push(mate.system)
		for (const step of mate.route) if (step.stop) exclude.push(step.system)
	}
	const target = KNOWLEDGE.nextTarget({
		state,
		empire,
		from: fleet.system,
		exclude,
		closed,
	})
	if (target)
		COMMANDS.apply({
			state,
			command: {
				kind: "move-fleet",
				empire,
				fleet: fleet.id,
				stops: [target.system],
			},
		})
}

function step({ state }: StepParams): void {
	for (const fleet of state.fleets.fleets.filter(
		(candidate) => candidate.role === "survey",
	))
		extend({ state, fleet })
}

export const AI_SURVEY = { step }
