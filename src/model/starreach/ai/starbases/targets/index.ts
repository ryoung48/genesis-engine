import { ACTOR_ROSTER } from "@/model/starreach/actors/roster"
import type { EmpireParams } from "@/model/starreach/ai/starbases/types"
import type { Candidate, UnfriendlyParams, FriendlyParams, FrontierParams, WithinParams, Order, PriorityParams, ScoreParams, SystemRef, Tally } from "@/model/starreach/ai/starbases/targets/types"
import { ATTITUDES } from "@/model/starreach/diplomacy/attitudes"
import { RELATIONS } from "@/model/starreach/diplomacy/relations"
import type { PactKind } from "@/model/starreach/diplomacy/relations/types"
import { KNOWLEDGE } from "@/model/starreach/knowledge"
import { STARBASE_CATALOG } from "@/model/starreach/starbases/catalog"
import { STARBASE_RECORDS } from "@/model/starreach/starbases/records"
import { TABLES } from "@/model/starreach/tables"
import { GRAPH } from "@/model/shared/graph"

const CONSTANTS = STARBASE_CATALOG.CONSTANTS
const MIN_HABITABILITY = TABLES.habitability().constants[0].aiMinHabitabilityToColonize
const FRONTIER_JUMPS = 2
const FRIENDLY_PACTS: readonly PactKind[] = ["nap", "defensive-pact"]

function lanes({ state, system }: SystemRef): Int32Array {
	const { laneAdjOffset, laneAdjList } = state.galaxy
	return laneAdjList.subarray(laneAdjOffset[system]!, laneAdjOffset[system + 1]!)
}

function friendly({ state, empire, other }: FriendlyParams): boolean {
	if (FRIENDLY_PACTS.some((kind) => RELATIONS.holds({ state, kind, from: empire, to: other }))) return true
	if (RELATIONS.holds({ state, kind: "federation", from: empire, to: other })) return true
	return RELATIONS.holds({ state, kind: "subject", from: empire, to: other }) || RELATIONS.holds({ state, kind: "subject", from: other, to: empire })
}

function ownersWithin({ state, system, jumps }: Pick<WithinParams, "state" | "system" | "jumps">): number[] {
	const { galaxy } = state
	const graph = { adjOffset: galaxy.laneAdjOffset, adjList: galaxy.laneAdjList }
	const { dist } = GRAPH.bfs({ graph, sources: [system], maxHops: jumps })
	const owners: number[] = []
	for (let other = 0; other < dist.length; other++) {
		const owner = galaxy.systemOwner[other]!
		if (dist[other]! >= 0 && owner >= 0) owners.push(owner)
	}
	return owners
}

function unfriendly({ state, empire, owner }: UnfriendlyParams): boolean {
	return owner !== empire && !ACTOR_ROSTER.isActor({ state, empire: owner }) && !friendly({ state, empire, other: owner })
}

function foreignNear({ state, empire, system, jumps }: WithinParams): boolean {
	return ownersWithin({ state, system, jumps }).some((owner) => unfriendly({ state, empire, owner }))
}

function hostileNear({ state, empire, system, jumps }: WithinParams): boolean {
	return ownersWithin({ state, system, jumps }).some((owner) => RELATIONS.holds({ state, kind: "rival", from: empire, to: owner }) || RELATIONS.holds({ state, kind: "rival", from: owner, to: empire }) || RELATIONS.holds({ state, kind: "war", from: empire, to: owner }) || RELATIONS.holds({ state, kind: "war", from: owner, to: empire }) || ATTITUDES.of({ state, holder: owner, target: empire }) === "hostile")
}

function foreignNeighbor({ state, empire, system }: FrontierParams): boolean {
	return ownersWithin({ state, system, jumps: 1 }).some((owner) => unfriendly({ state, empire, owner }))
}

function bottleneck({ state, system }: SystemRef): boolean {
	const direction = new Map<number, number>()
	let edge = [...lanes({ state, system })]
	for (const next of edge) direction.set(next, next)
	for (let hops = 1; hops < CONSTANTS.bottleneckRadius; hops++) {
		const reached: number[] = []
		for (const from of edge) {
			for (const next of lanes({ state, system: from })) {
				if (next === system) continue
				const known = direction.get(next)
				if (known === undefined) {
					direction.set(next, direction.get(from)!)
					reached.push(next)
				} else if (known !== direction.get(from)) return false
			}
		}
		edge = reached
	}
	return true
}

function frontier({ state, empire, system }: FrontierParams): boolean {
	return bottleneck({ state, system }) && foreignNear({ state, empire, system, jumps: FRONTIER_JUMPS })
}

function tally({ state, empire }: EmpireParams): Tally {
	const colonies = new Map<number, number>()
	const taken = new Set<number>()
	for (const colony of state.colonies) {
		taken.add(colony.body)
		if (colony.empire === empire) colonies.set(colony.system, (colonies.get(colony.system) ?? 0) + 1)
	}
	const sites = new Map<number, number>()
	for (const site of state.megastructures.sites) if (site.empire === empire) sites.set(site.system, (sites.get(site.system) ?? 0) + 1)
	const bypasses = new Set<number>()
	for (const bypass of state.actors.bypasses) if (bypass.active) bypasses.add(bypass.a).add(bypass.b)
	const capitals = new Set<number>()
	for (const sector of state.sectors.list) {
		const capital = state.colonies[sector.capital]
		if (sector.empire === empire && capital !== undefined) capitals.add(capital.system)
	}
	return { colonies, taken, sites, bypasses, capitals }
}

function habitable({ state, empire, system, tally: counts }: ScoreParams): number {
	return KNOWLEDGE.visibleBodies({ state, empire, system }).filter((body) => body.habitability >= MIN_HABITABILITY && !counts.taken.has(body.body)).length
}

function score(params: ScoreParams): number {
	const { system, tally: counts } = params
	let total = CONSTANTS.aiColonyScore * (counts.colonies.get(system) ?? 0)
	total += CONSTANTS.aiHabitablePlanetScore * habitable(params)
	total += CONSTANTS.aiMegastructureScore * (counts.sites.get(system) ?? 0)
	if (counts.bypasses.has(system)) total += CONSTANTS.aiBypassScore
	if (frontier(params)) total += CONSTANTS.aiChokepointScore
	if (counts.capitals.has(system)) total += CONSTANTS.aiSectorCapitalScore
	return total
}

function candidates({ state, empire }: EmpireParams): Candidate[] {
	const counts = tally({ state, empire })
	const found: Candidate[] = []
	for (const outpost of state.territory.outposts) {
		if (outpost.empire !== empire) continue
		const level = STARBASE_RECORDS.read({ state, system: outpost.system, empire }).level
		if (level >= STARBASE_CATALOG.MAX_RANK) continue
		found.push({ system: outpost.system, level, score: score({ state, empire, system: outpost.system, tally: counts }) })
	}
	return found
}

function priority({ candidate }: PriorityParams): number {
	return candidate.score * STARBASE_CATALOG.level({ rank: candidate.level }).aiWeight
}

function order({ state, empire }: EmpireParams): Order {
	const home = state.galaxy.homes[empire]!
	const ranked = candidates({ state, empire }).filter((candidate) => candidate.score > 0)
	const fresh = ranked.filter((candidate) => candidate.level === 0).sort((a, b) => Number(b.system === home) - Number(a.system === home) || b.score - a.score || a.system - b.system)
	const raised = ranked.filter((candidate) => candidate.level > 0).sort((a, b) => priority({ candidate: b }) - priority({ candidate: a }) || a.system - b.system)
	return { fresh: fresh.map((candidate) => candidate.system), raised: raised.map((candidate) => candidate.system) }
}

export const AI_STARBASE_TARGETS = { frontier, bottleneck, foreignNear, hostileNear, foreignNeighbor, order }
