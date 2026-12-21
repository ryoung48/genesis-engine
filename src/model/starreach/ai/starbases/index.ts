import { ACTOR_ROSTER } from "@/model/starreach/actors/roster"
import { AI_BUDGET } from "@/model/starreach/ai/budget"
import { AI_RINGS } from "@/model/starreach/ai/starbases/rings" // M33
import { AI_STARBASE_ROLES } from "@/model/starreach/ai/starbases/roles"
import { AI_STARBASE_TARGETS } from "@/model/starreach/ai/starbases/targets"
import type { CostParams, EmpireParams, SystemsParams } from "@/model/starreach/ai/starbases/types"
import { COMMANDS } from "@/model/starreach/commands"
import { STARBASE_CATALOG } from "@/model/starreach/starbases/catalog"
import { STARBASE_RECORDS } from "@/model/starreach/starbases/records"
import type { StepParams } from "@/model/starreach/tick/registry/types"

function costOf({ state, command }: CostParams): Record<string, number> {
	if (command.kind === "build-starbase-module") return STARBASE_CATALOG.module({ id: command.module })!.cost
	if (command.kind === "build-starbase-building") return STARBASE_CATALOG.building({ id: command.building })!.cost
	const level = STARBASE_RECORDS.read({ state, system: command.system, empire: command.empire }).level
	return STARBASE_CATALOG.level({ rank: level + 1 }).cost
}

function attempt({ state, command }: CostParams): boolean {
	if (!AI_BUDGET.affords({ state, empire: command.empire, category: "starbases", cost: costOf({ state, command }) })) return false
	if (!COMMANDS.validate({ state, command }).accepted) return false
	return AI_BUDGET.apply({ state, command, category: "starbases" }).accepted
}

function committed({ state, empire }: EmpireParams): number {
	const rising = STARBASE_RECORDS.ofEmpire({ state, empire }).filter(
		(starbase) => starbase.level === 0 && starbase.queue.some((order) => order.kind === "level"),
	)
	return STARBASE_RECORDS.aboveOutpost({ state, empire }) + rising.length
}

function upgrade({ state, empire, systems }: SystemsParams): boolean {
	return systems.some((system) => attempt({ state, command: { kind: "upgrade-starbase", empire, system } }))
}

function fill({ state, empire }: EmpireParams): boolean {
	const home = state.galaxy.homes[empire]!
	const raised = STARBASE_RECORDS.ofEmpire({ state, empire })
		.filter((starbase) => starbase.level > 0)
		.sort((a, b) => Number(b.system === home) - Number(a.system === home))
	return raised.some((starbase) => AI_STARBASE_ROLES.items({ state, starbase }).some((command) => attempt({ state, command })))
}

function empireStep({ state, empire }: EmpireParams): void {
	const order = AI_STARBASE_TARGETS.order({ state, empire })
	const room = committed({ state, empire }) < Math.floor(STARBASE_RECORDS.capacity({ state, empire }))
	if (room && upgrade({ state, empire, systems: order.fresh })) return
	if (fill({ state, empire })) return
	if (upgrade({ state, empire, systems: order.raised })) return
	AI_RINGS.step({ state, empire }) // M33
}

function step({ state }: StepParams): void {
	for (let empire = 0; empire < state.stockpiles.length; empire++) {
		if (ACTOR_ROSTER.runsAi({ state, empire }) && ACTOR_ROSTER.hasBorders({ state, empire })) empireStep({ state, empire }) // M37b
	}
}

export const AI_STARBASES = { step }
