import { ACTOR_ROSTER } from "@/model/starreach/actors/roster"
import { CHOICE } from "@/model/starreach/ai/choice"
import type { EmpireParams, GroupParams } from "@/model/starreach/ai/policies/types"
import { COMMANDS } from "@/model/starreach/commands"
import { CONDITIONS } from "@/model/starreach/conditions"
import { POLICIES } from "@/model/starreach/politics/policies"
import type { StepParams } from "@/model/starreach/tick/registry/types"

const OWNED_GROUPS: ReadonlySet<string> = new Set(["artificial-intelligence-policy", "refugees"])

function revise({ state, empire, context, group }: GroupParams): void {
	if (!POLICIES.changeableIn({ state, empire, context, group })) return
	const options = POLICIES.optionsIn({ context, group })
	const pick = CHOICE.best({ context, options })
	if (pick === undefined) return
	const current = POLICIES.held({ state, empire, group })
	const target = options.find((option) => option.id === pick)!
	if (current !== undefined && (current.id === pick || CONDITIONS.weight({ weight: current.weight, context }) >= CONDITIONS.weight({ weight: target.weight, context }))) return
	COMMANDS.apply({ state, command: { kind: "set-policy", empire, group: group.id, option: pick } })
}

function reviseEmpire({ state, empire }: EmpireParams): void {
	let context = POLICIES.context({ state, empire })
	for (const group of POLICIES.groupsIn({ context })) {
		if (OWNED_GROUPS.has(group.id)) continue
		revise({ state, empire, context, group })
		context = { ...context, policyFlags: state.policies[empire]!.flags }
	}
}

function step({ state }: StepParams): void {
	for (let empire = 0; empire < state.policies.length; empire++) {
		if (!ACTOR_ROSTER.runsAi({ state, empire })) continue
		reviseEmpire({ state, empire })
	}
}

export const AI_POLICIES = { step }
