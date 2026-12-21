import type { ColonyParams, EmpireParams } from "@/model/starreach/ai/assembly/types"
import { ACTOR_ROSTER } from "@/model/starreach/actors/roster"
import { COLONY } from "@/model/starreach/colonies"
import { BUILDINGS } from "@/model/starreach/colonies/buildings"
import { PREREQUISITES } from "@/model/starreach/colonies/prerequisites"
import { COMMANDS } from "@/model/starreach/commands"
import type { StepParams } from "@/model/starreach/tick/registry/types"

const CLONE_VATS = "clone-vats"
const MACHINE_PLANT = "machine-assembly-plant"
const MIN_FREE_HOUSING = 100

function wanted({ state, empire }: EmpireParams): string | undefined {
	if (state.empireTypes[empire]!.kind === "machine") return MACHINE_PLANT
	return PREREQUISITES.met({ state, empire, techs: ["cloning"] }) ? CLONE_VATS : undefined
}

function present({ colony, building }: Pick<ColonyParams, "colony" | "building">): boolean {
	return colony.buildings.some((built) => built.id === building) || colony.queue.some((item) => (item.kind === "building" || item.kind === "upgrade") && item.target === building)
}

function affordable({ state, empire, building }: Pick<ColonyParams, "state" | "empire" | "building">): boolean {
	const stock = state.stockpiles[empire]!
	const row = BUILDINGS.row(building)!
	return Object.entries(row.upkeep).every(([resource, amount]) => resource === "nanites" || stock.net[resource as keyof typeof stock.net] - amount >= 0)
}

function queueOn({ state, empire, colony, building }: ColonyParams): boolean {
	if (present({ colony, building }) || colony.occupier !== COLONY.NO_OCCUPIER) return false
	if (COLONY.housing({ state, colony: colony.id }) - COLONY.totalPops({ groups: colony.groups }) < MIN_FREE_HOUSING) return false
	for (const slot of COLONY.ZONE_SLOTS) {
		if (colony.zones[slot] === "") continue
		const command = { kind: "queue-building", empire, colony: colony.id, slot, building } as const
		if (!COMMANDS.validate({ state, command }).accepted) continue
		COMMANDS.apply({ state, command })
		return true
	}
	return false
}

function plan({ state, empire }: EmpireParams): void {
	const building = wanted({ state, empire })
	if (building === undefined || !affordable({ state, empire, building })) return
	const colonies = state.colonies.filter((colony) => colony.empire === empire).sort((a, b) => b.capitalTier - a.capitalTier || a.id - b.id)
	for (const colony of colonies) {
		if (queueOn({ state, empire, colony, building })) return
	}
}

function step({ state }: StepParams): void {
	for (let empire = 0; empire < state.empireTypes.length; empire++) {
		if (ACTOR_ROSTER.runsAi({ state, empire })) plan({ state, empire })
	}
}

export const AI_ASSEMBLY = { step }
