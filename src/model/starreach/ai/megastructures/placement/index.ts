import type { PlacementParams, SystemEmpireParams } from "@/model/starreach/ai/megastructures/placement/types"
import { MEGASTRUCTURE_SITES } from "@/model/starreach/megastructures/sites"
import { GRAPH } from "@/model/shared/graph"
import { STARBASE_CATALOG } from "@/model/starreach/starbases/catalog"
import { STARBASE_RECORDS } from "@/model/starreach/starbases/records"
import { TABLES } from "@/model/starreach/tables"

const CONSTANTS = TABLES.megastructures().constants[0]!
const SHELL_FAMILY = "solar-shell"
const CITADEL_FAMILY = "deep-space-citadel"
const GUN_FAMILY = "dyson-gun"
const CATAPULT_FAMILY = "catapult"
const FORTRESS_RANK = STARBASE_CATALOG.rankOf({ id: "star-fortress" })
const UNFORTIFIED_FACTOR = 0.1 // 18_dyson_swarm.txt 196-206, 19_deep_space_citadel.txt 124-128, 31_dyson_gun.txt: a starbase below a star fortress weighs a tenth
const NEIGHBOR_BONUS = 5 // 19_deep_space_citadel.txt 130-137 (add 5 beside a foreign system); the base factor is the table's aiWeight
const SWARM_SKIPPED_DEPOSITS: ReadonlySet<string> = new Set(["energy-1", "energy-2"]) // 18_dyson_swarm.txt 168-178 (the AI skips d_energy_1 and d_energy_2 stars)
const GUN_RICH_ENERGY = 30000 // 31_dyson_gun.txt 123-129
const GUN_RICH_FACTOR = 2
const GUN_NEIGHBOR_FACTOR = 0.1 // 31_dyson_gun.txt 148-156
const GUN_ETHIC_FACTORS: readonly { ethics: readonly string[]; factor: number }[] = [ // 31_dyson_gun.txt 131-147
	{ ethics: ["peaceful", "fanatic-peaceful"], factor: 0.1 },
	{ ethics: ["martial", "fanatic-martial"], factor: 2 },
	{ ethics: ["xenophile", "fanatic-xenophile"], factor: 0.1 },
	{ ethics: ["xenophobe", "fanatic-xenophobe"], factor: 2 },
]

function fortified({ state, empire, system }: SystemEmpireParams): boolean {
	return STARBASE_RECORDS.read({ state, system, empire }).level >= FORTRESS_RANK
}

function foreignNeighbor({ state, empire, system }: SystemEmpireParams): boolean {
	const { laneAdjOffset, laneAdjList, systemOwner } = state.galaxy
	for (let index = laneAdjOffset[system]!; index < laneAdjOffset[system + 1]!; index++) {
		const owner = systemOwner[laneAdjList[index]!]!
		if (owner >= 0 && owner !== empire) return true
	}
	return false
}

function swarm({ state, empire, system }: SystemEmpireParams): number {
	const deposits = state.worlds.deposits.deposits[MEGASTRUCTURE_SITES.starOf({ state, system })] ?? []
	if (deposits.some((id) => SWARM_SKIPPED_DEPOSITS.has(id))) return 0
	return fortified({ state, empire, system }) ? 1 : UNFORTIFIED_FACTOR
}

function citadel({ state, empire, system }: SystemEmpireParams): number {
	const base = 1 + (foreignNeighbor({ state, empire, system }) ? NEIGHBOR_BONUS : 0)
	return fortified({ state, empire, system }) ? base : base * UNFORTIFIED_FACTOR
}

function catapultNear({ state, empire, system }: SystemEmpireParams): boolean {
	const { galaxy } = state
	const { dist } = GRAPH.bfs({ graph: { adjOffset: galaxy.laneAdjOffset, adjList: galaxy.laneAdjList }, sources: [system], maxHops: CONSTANTS.gunCatapultJumps })
	return state.megastructures.sites.some((site) => site.empire === empire && site.family === CATAPULT_FAMILY && site.system !== system && dist[site.system]! >= 0)
}

function gun({ state, empire, system }: SystemEmpireParams): number {
	if (state.megastructures.sites.some((site) => site.empire === empire && site.family === GUN_FAMILY)) return 0
	if (catapultNear({ state, empire, system })) return 0
	const ethics = state.governments[empire]!.ethics
	let weight = state.stockpiles[empire]!.resources.energy >= GUN_RICH_ENERGY ? GUN_RICH_FACTOR : 1
	for (const row of GUN_ETHIC_FACTORS) if (ethics.some((ethic) => row.ethics.includes(ethic))) weight *= row.factor
	return foreignNeighbor({ state, empire, system }) ? weight * GUN_NEIGHBOR_FACTOR : weight
}

function weightOf({ state, empire, family, system }: PlacementParams): number | undefined {
	switch (family) {
		case SHELL_FAMILY:
			return swarm({ state, empire, system })
		case CITADEL_FAMILY:
			return citadel({ state, empire, system })
		case GUN_FAMILY:
			return gun({ state, empire, system })
		default:
			return undefined
	}
}

export const AI_MEGASTRUCTURE_PLACEMENT = { weightOf }
