import type {
	BlockNearbyParams,
	BuildGalaxyNationsParams,
	FindNestedParams,
	GalaxyNations,
	GrowNationsParams,
	PlaceCapitalsParams,
	SelectCapitalsParams,
	TechScale,
} from "@/model/celestial/galaxy/nations/types"
import { GRAPH_PARTITION } from "@/model/history/sim/graph-partition"
import { NORMAL } from "@/model/shared/math/normal"
import { PriorityHeap } from "@/model/shared/min-heap"
import { RNG } from "@/model/shared/random/rng"

const REACH_LANES: Record<TechScale, number> = {
	"early-ftl": 1.5,
	"established-ftl": 4,
	"mature-ftl": Infinity,
}

const SYSTEMS_PER_NATION = 36
const CAPITAL_SPACING_LANES = 4
const EXPANSION_SPREAD = 0.7
const MIN_EXPANSION = 0.2
const MAX_EXPANSION = 4
const NESTED_BORDER_SHARE = 0.7
const MAX_RELOCATION_ROUNDS = 30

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

function placeCapitals({
	candidates,
	placed,
	count,
	adjOffset,
	adjList,
}: PlaceCapitalsParams): number[] {
	const blocked = new Uint8Array(adjOffset.length - 1)
	const block = (start: number) =>
		blockNearby({
			start,
			lanes: CAPITAL_SPACING_LANES - 1,
			blocked,
			adjOffset,
			adjList,
		})
	placed.forEach(block)
	const chosen: number[] = []
	for (const system of candidates) {
		if (chosen.length === count) break
		if (blocked[system]) continue
		chosen.push(system)
		block(system)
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

function systemCounts({
	assignment,
	count,
}: Pick<FindNestedParams, "assignment" | "count">): Int32Array {
	const size = new Int32Array(count)
	for (const nation of assignment) if (nation >= 0) size[nation]!++
	return size
}

function findNested({
	assignment,
	mapNeighbors,
	count,
}: FindNestedParams): Set<number> {
	const { adjOffset, adjList } = mapNeighbors
	const size = systemCounts({ assignment, count })
	const borders = Array.from({ length: count }, () => new Map<number, number>())
	assignment.forEach((nation, system) => {
		if (nation < 0) return
		const border = borders[nation]!
		for (let j = adjOffset[system]!; j < adjOffset[system + 1]!; j++) {
			const other = assignment[adjList[j]!]!
			if (other !== nation) border.set(other, (border.get(other) ?? 0) + 1)
		}
	})
	const nested = new Set<number>()
	borders.forEach((border, nation) => {
		const total = [...border.values()].reduce((sum, length) => sum + length, 0)
		for (const [other, length] of border)
			if (
				other >= 0 &&
				size[other]! > size[nation]! &&
				length >= total * NESTED_BORDER_SHARE
			)
				nested.add(nation)
	})
	return nested
}

function selectCapitals({
	r_edge,
	mapNeighbors,
	seed,
	adjOffset,
	adjList,
}: SelectCapitalsParams): number[] {
	const systems = RNG.createRng({ seed: seed ^ 0xdeadbeef }).shuffle(
		Array.from(r_edge.keys()).filter((system) => !r_edge[system]),
	)
	const capitals = placeCapitals({
		candidates: systems,
		placed: [],
		count: Math.ceil(systems.length / SYSTEMS_PER_NATION),
		adjOffset,
		adjList,
	})
	const tried = new Set(capitals)
	for (let round = 0; round < MAX_RELOCATION_ROUNDS; round++) {
		// Growth without a reach limit shows who would end up inside whom, so
		// capitals stay in the same places at every tech scale.
		const nested = findNested({
			assignment: grow({
				r_edge,
				capitals,
				reachLanes: Infinity,
				seed,
				adjOffset,
				adjList,
			}),
			mapNeighbors,
			count: capitals.length,
		})
		const moved = placeCapitals({
			candidates: systems.filter((system) => !tried.has(system)),
			placed: capitals,
			count: nested.size,
			adjOffset,
			adjList,
		})
		if (moved.length === 0) break
		const relocated = [...nested]
		moved.forEach((system, index) => {
			capitals[relocated[index]!] = system
			tried.add(system)
		})
	}
	return capitals
}

function build({
	r_edge,
	mapNeighbors,
	techScale,
	adjOffset,
	adjList,
	seed,
}: BuildGalaxyNationsParams): GalaxyNations {
	const capitals = selectCapitals({
		r_edge,
		mapNeighbors,
		seed,
		adjOffset,
		adjList,
	})
	const assignment = grow({
		r_edge,
		capitals,
		reachLanes: REACH_LANES[techScale],
		seed,
		adjOffset,
		adjList,
	})
	return {
		assignment,
		seeds: Int32Array.from(capitals),
		size: systemCounts({ assignment, count: capitals.length }),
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
