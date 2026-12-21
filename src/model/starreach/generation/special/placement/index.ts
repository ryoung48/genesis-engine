import { GRAPH } from "@/model/shared/graph"
import type { AssignSpecialParams, ChanceParams, CountParams, SpacedParams } from "@/model/starreach/generation/special/placement/types"
import { TABLES } from "@/model/starreach/tables"

const PERCENT = 100
const GUARDIAN_GROUP = "guardian"

function chanceOf({ spawn, poolWeight, systemCount }: ChanceParams): number {
	const divisor = TABLES.specialSystems().constants[0].scaledSpawnDivisor
	if (spawn.spawnChance > 0) return spawn.spawnChance / PERCENT
	if (spawn.scaledSpawnChance > 0) return Math.min(1, (spawn.scaledSpawnChance * systemCount) / (divisor * PERCENT))
	if (spawn.usageWeight <= 0 || poolWeight <= 0) return 0
	return 1 - (1 - spawn.usageWeight / (poolWeight + spawn.usageWeight)) ** systemCount
}

function countOf({ spawn, poolWeight, systemCount, open, rng }: CountParams): number {
	if (spawn.maxInstances <= 1) return rng.random() < chanceOf({ spawn, poolWeight, systemCount }) ? 1 : 0
	const gated = spawn.spawnChance > 0 || spawn.scaledSpawnChance > 0 // M25: rows that repeat (L-gates, drone and amoeba systems) draw once per open system, capped at max_instances
	if (gated && rng.random() >= chanceOf({ spawn, poolWeight, systemCount })) return 0
	if (spawn.usageWeight <= 0) return 1
	const each = Math.min(1, spawn.usageWeight / (poolWeight + spawn.usageWeight))
	let drawn = 0
	for (let index = 0; index < open; index++) if (rng.random() < each) drawn += 1
	return Math.min(spawn.maxInstances, drawn)
}

function nextToSpaced({ graph, assignment, system, spaced }: SpacedParams): boolean {
	for (let index = graph.laneAdjOffset[system]!; index < graph.laneAdjOffset[system + 1]!; index++) {
		if (spaced.has(assignment.template[graph.laneAdjList[index]!]!)) return true
	}
	return false
}

function assign({ assignment, graph, homes, templates, poolWeight, rng }: AssignSpecialParams): void {
	const table = TABLES.specialSystems()
	const systemCount = assignment.template.length
	const awayFromHomes = table.constants[0].avoidHomeJumps + 1
	const awayForGuardians = TABLES.actors().constants[0].guardianSystemMinJumps
	const spaced = new Set(table.spawns.filter((row) => row.spaced).map((row) => row.id))
	const { dist } = GRAPH.bfs({ graph: { adjOffset: graph.laneAdjOffset, adjList: graph.laneAdjList }, sources: [...homes], maxHops: Number.MAX_SAFE_INTEGER })
	for (const spawn of table.spawns) {
		if (spawn.maxInstances <= 0 || !templates.has(spawn.id)) continue
		const minJumps = spawn.group === GUARDIAN_GROUP ? awayForGuardians : awayFromHomes
		const candidates = (): number[] => {
			const open: number[] = []
			for (let system = 0; system < systemCount; system++) {
				if (assignment.template[system] === "" && dist[system]! >= minJumps && !(spawn.spaced && nextToSpaced({ graph, assignment, system, spaced }))) open.push(system)
			}
			return open
		}
		const wanted = countOf({ spawn, poolWeight, systemCount, open: candidates().length, rng })
		for (let placed = 0; placed < wanted; placed++) {
			const open = candidates()
			if (open.length > 0) assignment.template[rng.choice(open)] = spawn.id
		}
	}
}

export const SPECIAL_PLACEMENT = { assign }
