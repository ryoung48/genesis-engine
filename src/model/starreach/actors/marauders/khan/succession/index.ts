import { ACTOR_FLEETS } from "@/model/starreach/actors/fleet"
import { SATRAPY } from "@/model/starreach/actors/marauders/khan/satrapy"
import type { FoundParams, GrantParams, GroupParams, StateRef } from "@/model/starreach/actors/marauders/khan/succession/types"
import { ACTOR_ROSTER } from "@/model/starreach/actors/roster"
import { PERSONALITY } from "@/model/starreach/diplomacy/relations/personality"
import { GRAPH } from "@/model/shared/graph"
import { STATE } from "@/model/starreach/state"
import { TABLES } from "@/model/starreach/tables"
import { BREAKAWAY } from "@/model/starreach/revolts/breakaway"
import { UPRISING } from "@/model/starreach/revolts/uprising"
import { WAR_PEACE } from "@/model/starreach/war/peace"
import { WAR_RECORDS } from "@/model/starreach/war/records"

const C = TABLES.actors().constants[0]
const GRANTED = ["minerals", "energy", "alloys", "consumer-goods", "food"] as const
const KHANATE_PERSONALITY = "honorbound-warriors"
const FEDERATION_PERSONALITY = "peaceful-traders"

function planets({ state, empire }: GrantParams): number {
	return state.colonies.filter((colony) => colony.empire === empire).length + state.stockpiles[empire]!.outposts
}

function owned({ state, empire }: GrantParams): number[] {
	const found: number[] = []
	state.galaxy.systemOwner.forEach((owner, system) => {
		if (owner === empire) found.push(system)
	})
	return found
}

function grant({ state, empire }: GrantParams): void {
	const stock = state.stockpiles[empire]!.resources
	for (const resource of GRANTED) stock[resource] += C.successorGrant
	stock.influence += C.successorInfluence
}

function endWars({ state, horde }: Pick<FoundParams, "state" | "horde">): void {
	for (const war of WAR_RECORDS.warsOf({ state, empire: horde })) WAR_PEACE.settle({ state, war, winner: null, how: "agreed" })
}

function disband({ state, horde }: Pick<FoundParams, "state" | "horde">): void {
	for (const fleet of ACTOR_FLEETS.ofEmpire({ state, empire: horde })) ACTOR_FLEETS.disband({ state, fleet })
}

function groups({ state, horde, count }: GroupParams): number[][] {
	const rng = STATE.rng({ state })
	const systems = owned({ state, empire: horde })
	const settled = systems.filter((system) => state.colonies.some((colony) => colony.system === system))
	const seeds = [...settled].sort(() => rng.random() - 0.5).slice(0, count)
	const { galaxy } = state
	const graph = { adjOffset: galaxy.laneAdjOffset, adjList: galaxy.laneAdjList }
	const distances = seeds.map((seed) => GRAPH.bfs({ graph, sources: [seed], maxHops: Number.MAX_SAFE_INTEGER }).dist)
	const found: number[][] = Array.from({ length: seeds.length }, (): number[] => [])
	for (const system of systems) {
		let best = 0
		distances.forEach((dist, index) => {
			const here = dist[system]! < 0 ? Number.MAX_SAFE_INTEGER : dist[system]!
			const lead = distances[best]![system]! < 0 ? Number.MAX_SAFE_INTEGER : distances[best]![system]!
			if (here < lead) best = index
		})
		found[best]!.push(system)
	}
	return found
}

function diadochi({ state, horde }: Pick<FoundParams, "state" | "horde">): void {
	const holdings = owned({ state, empire: horde })
	const wanted = planets({ state, empire: horde }) < C.diadochiSmallPlanets || holdings.length < C.diadochiSmallSystems ? 2 : 4
	const founder = BREAKAWAY.majoritySpecies({ state, colonies: state.colonies.filter((colony) => colony.empire === horde) })
	const made = groups({ state, horde, count: wanted }).map((systems) => UPRISING.rise({ state, from: horde, systems, founder, rule: "split" }))
	for (const empire of made) grant({ state, empire })
}

function reborn({ state, horde, personality }: FoundParams): void {
	state.actors.records = state.actors.records.filter((record) => record.empire !== horde)
	PERSONALITY.assign({ state, empire: horde, id: personality })
	grant({ state, empire: horde })
}

function pick({ state, horde }: Pick<FoundParams, "state" | "horde">): "diadochi" | "khanate" | "federation" | "old-ways" {
	const settled = planets({ state, empire: horde }) > 0
	const satraps = state.actors.khan.satraps.length
	const options = [
		{ v: "diadochi" as const, w: planets({ state, empire: horde }) < C.diadochiMinPlanets ? 0 : C.diadochiWeight },
		{ v: "khanate" as const, w: settled ? C.khanateWeight : 0 },
		{ v: "federation" as const, w: settled && satraps >= C.federationMinSatrapies ? C.federationWeight : 0 },
		{ v: "old-ways" as const, w: settled ? 0 : C.oldWaysWeight },
	]
	return STATE.rng({ state }).weightedChoice(options.filter((entry) => entry.w > 0)) ?? "old-ways"
}

function splinter({ state }: StateRef): void {
	const { khan } = state.actors
	const horde = khan.record.empire
	const outcome = pick({ state, horde })
	SATRAPY.release({ state })
	disband({ state, horde })
	endWars({ state, horde })
	if (outcome === "old-ways") {
		ACTOR_ROSTER.recordOf({ state, empire: horde })!.kind = "marauder"
		khan.status = "none"
		khan.defeats = 0
		khan.record = { ...khan.record, empire: -1 }
		return
	}
	if (outcome === "diadochi") {
		diadochi({ state, horde })
		endWars({ state, horde })
	} else reborn({ state, horde, personality: outcome === "khanate" ? KHANATE_PERSONALITY : FEDERATION_PERSONALITY })
	khan.status = "over"
}

export const SUCCESSION = { splinter, planets }
