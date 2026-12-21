import { FAUNA_SPECIES } from "@/model/starreach/actors/fauna/species"
import type { StateRef, SystemRef } from "@/model/starreach/actors/fauna/types"
import type { TargetParams } from "@/model/starreach/actors/fauna/wander/types"
import { ACTOR_ROSTER } from "@/model/starreach/actors/roster"
import { COMMANDS } from "@/model/starreach/commands"
import { FLEETS } from "@/model/starreach/fleets"
import { GRAPH } from "@/model/shared/graph"
import { STATE } from "@/model/starreach/state"
import { TABLES } from "@/model/starreach/tables"

const C = TABLES.fauna().constants[0]
const MONTHLY_CHANCE = 1 - (1 - C.moveChancePercent / 100) ** C.weeksPerMonth
const RANGE = Math.round(C.wanderFactor * C.wanderMaxJumps)
const BORDERLESS = "amoeba_borderless"

function crowded({ state, system }: SystemRef): boolean {
	return state.fleets.fleets.some((fleet) => fleet.system === system && fleet.role === "military" && ACTOR_ROSTER.kindOf({ state, empire: fleet.empire }) !== "fauna")
}

function targets({ state, record }: TargetParams): number[] {
	const { galaxy } = state
	const country = FAUNA_SPECIES.country({ country: record.country })
	const { dist } = GRAPH.bfs({ graph: { adjOffset: galaxy.laneAdjOffset, adjList: galaxy.laneAdjList }, sources: [record.home], maxHops: RANGE })
	const found: number[] = []
	for (let system = 0; system < galaxy.systemCount; system++) {
		if (dist[system]! < 1 || system === record.system) continue
		if (galaxy.systemOwner[system]! >= 0 && record.country !== BORDERLESS) continue
		if (country.avoidsEnemies && crowded({ state, system })) continue
		found.push(system)
	}
	return found
}

function month({ state }: StateRef): void {
	const rng = STATE.rng({ state })
	for (const record of state.actors.fauna.fleets) {
		if (!record.wanders) continue
		const fleet = FLEETS.find({ state, id: record.fleet })
		if (fleet === undefined || fleet.travelLeft > 0 || fleet.route.length > 0 || rng.random() >= MONTHLY_CHANCE) continue
		const options = targets({ state, record })
		if (options.length === 0) continue
		COMMANDS.apply({ state, command: { kind: "move-fleet", empire: fleet.empire, fleet: fleet.id, stops: [rng.choice(options)] } })
	}
}

export const FAUNA_WANDER = { month, RANGE }
