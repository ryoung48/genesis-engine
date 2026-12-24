import type {
	BlockNearbyParams,
	BuildGalaxyNationsParams,
	GalaxyNations,
	GrowNationsParams,
	SelectHomeworldsParams,
	TechScale,
	TechScaleProfile,
} from "@/model/celestial/galaxy/nations/types"
import { GRAPH_PARTITION } from "@/model/history/sim/graph-partition"
import { NORMAL } from "@/model/shared/math/normal"
import { PriorityHeap } from "@/model/shared/min-heap"
import { RNG } from "@/model/shared/random/rng"

const TECH_SCALES: Record<TechScale, TechScaleProfile> = {
	"early-ftl": { homeworldSpacingLanes: 3, reachLanes: 3 },
	"established-ftl": { homeworldSpacingLanes: 4, reachLanes: 7 },
	"mature-ftl": { homeworldSpacingLanes: 4, reachLanes: Infinity },
}

const EXPANSION_SPREAD = 0.5
const MIN_EXPANSION = 0.4
const MAX_EXPANSION = 1.6

function blockNearby({
	start,
	lanes,
	blocked,
	adjOffset,
	adjList,
}: BlockNearbyParams): void {
	const seen = new Set([start])
	let ring = [start]
	for (let distance = 0; distance <= lanes; distance++) {
		const next: number[] = []
		for (const system of ring) {
			blocked[system] = 1
			for (let j = adjOffset[system]!; j < adjOffset[system + 1]!; j++) {
				const neighbor = adjList[j]!
				if (seen.has(neighbor)) continue
				seen.add(neighbor)
				next.push(neighbor)
			}
		}
		ring = next
	}
}

function selectHomeworlds({
	r_edge,
	homeworldHabitability,
	spacingLanes,
	seed,
	adjOffset,
	adjList,
}: SelectHomeworldsParams): number[] {
	const systems = RNG.createRng({ seed: seed ^ 0xdeadbeef }).shuffle(
		Array.from(r_edge.keys()).filter((system) => !r_edge[system]),
	)
	const natural = systems
		.filter((system) => homeworldHabitability[system]! > 0)
		.sort((a, b) => homeworldHabitability[b]! - homeworldHabitability[a]!)
	// A small galaxy can roll no natural homeworld at all; its one nation then
	// gets a reserved homeworld instead.
	if (natural.length === 0) return systems.slice(0, 1)
	const blocked = new Uint8Array(r_edge.length)
	const chosen: number[] = []
	for (const system of natural) {
		if (blocked[system]) continue
		chosen.push(system)
		blockNearby({
			start: system,
			lanes: spacingLanes - 1,
			blocked,
			adjOffset,
			adjList,
		})
	}
	return chosen
}

function rollExpansion(rng: ReturnType<typeof RNG.createRng>): number {
	const deviation = NORMAL.quantile(rng.uniform(0.001, 0.999))
	return Math.min(
		MAX_EXPANSION,
		Math.max(MIN_EXPANSION, Math.exp(EXPANSION_SPREAD * deviation)),
	)
}

function grow({
	r_edge,
	capitals,
	reachLanes,
	seed,
	adjOffset,
	adjList,
}: GrowNationsParams): Int32Array {
	const rng = RNG.createRng({ seed: seed ^ 0x6a09e667 })
	const assignment = new Int32Array(r_edge.length).fill(-1)
	const frontier = new PriorityHeap<{ system: number; nation: number }>()
	const expansion = capitals.map(() => rollExpansion(rng))
	capitals.forEach((system, nation) => {
		frontier.push(0, { system, nation })
	})
	for (let next = frontier.pop(); next; next = frontier.pop()) {
		const { system, nation } = next.value
		if (assignment[system]! >= 0) continue
		assignment[system] = nation
		const arrival = next.key + 1 / expansion[nation]!
		if (arrival > reachLanes) continue
		for (let j = adjOffset[system]!; j < adjOffset[system + 1]!; j++) {
			const neighbor = adjList[j]!
			if (!r_edge[neighbor] && assignment[neighbor]! < 0)
				frontier.push(arrival, { system: neighbor, nation })
		}
	}
	return assignment
}

function build({
	numSystems,
	r_edge,
	homeworldHabitability,
	techScale,
	adjOffset,
	adjList,
	seed,
}: BuildGalaxyNationsParams): GalaxyNations {
	const { homeworldSpacingLanes, reachLanes } = TECH_SCALES[techScale]
	const capitals = selectHomeworlds({
		r_edge,
		homeworldHabitability,
		spacingLanes: homeworldSpacingLanes,
		seed,
		adjOffset,
		adjList,
	})
	const assignment = grow({
		r_edge,
		capitals,
		reachLanes,
		seed,
		adjOffset,
		adjList,
	})
	const size = new Int32Array(capitals.length)
	for (let system = 0; system < numSystems; system++)
		if (assignment[system]! >= 0) size[assignment[system]!]!++
	return {
		assignment,
		seeds: Int32Array.from(capitals),
		size,
		// The same palette the galaxy cultures overlay uses, so both read as one
		// family of colors.
		colors: GRAPH_PARTITION.generatePartitionColors({
			count: capitals.length,
			rng: RNG.createRng({ seed: seed ^ 0x5bd1e995 }),
		}),
		count: capitals.length,
	}
}

export const GALAXY_NATIONS = { build }
