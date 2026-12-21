import { GRAPH } from "@/model/shared/graph"
import { FAUNA_SPAWN } from "@/model/starreach/actors/fauna/spawn"
import { BODIES } from "@/model/starreach/generation/bodies"
import { FLEETS } from "@/model/starreach/fleets"
import { STATE } from "@/model/starreach/state"
import { TABLES } from "@/model/starreach/tables"
import type { CandidateParams, PickParams, SpawnParams, StateRef } from "@/model/starreach/voidworms/cutholoids/types"

const C = TABLES.voidworms().cutholoids[0]
const COUNTRY = "cutholoids"
const ADULT = "cutholoids"
const ASTEROID_CLASSES = new Set(["asteroid", "crystal-asteroid", "hive-asteroid", "ice-asteroid"])
const BIG_BELT_BODIES = 3 // events/grand_archive_events.txt 2976-2980: a belt of more than three asteroids weighs 2 instead of 1
const CROWDED_FACTOR = 0.01 // line 2982-2987: a system already holding a cutholoid weighs 0.01 (the model keeps one site per system, so this only matters for neighbours)
const NEIGHBOUR_FACTOR = 0.1 // line 2988-2996: a neighbour of a cutholoid system weighs 0.1
const CLUSTER_MIN_JUMPS = TABLES.specialSystems().constants[0].avoidHomeJumps + 1 // Deviation: `has_star_flag = empire_cluster` is approximated by the same home exclusion every special spawn uses

function asteroids({ state, system }: SpawnParams): number {
	return BODIES.ofSystem({ state, system }).filter((body) => ASTEROID_CLASSES.has(state.worlds.bodies.classId[body]!)).length
}

function weightOf({ state, system }: SpawnParams): number {
	const { galaxy } = state
	const belt = asteroids({ state, system })
	const sites = new Set(state.voidworms.cutholoids.map((entry) => entry.system))
	let weight = belt > BIG_BELT_BODIES ? 2 : 1
	if (sites.has(system)) weight *= CROWDED_FACTOR
	for (let index = galaxy.laneAdjOffset[system]!; index < galaxy.laneAdjOffset[system + 1]!; index++) {
		if (sites.has(galaxy.laneAdjList[index]!)) {
			weight *= NEIGHBOUR_FACTOR
			break
		}
	}
	return weight
}

function surveyed({ state, system }: SpawnParams): boolean {
	for (let empire = 0; empire < state.galaxy.homes.length; empire++) {
		if (state.knowledge.surveyed[empire * state.galaxy.systemCount + system] === 1) return true
	}
	return false
}

function candidates({ state, distances, surveyedOnly }: CandidateParams): number[] {
	const { galaxy } = state
	const found: number[] = []
	const fleetSystems = new Set(state.fleets.fleets.map((fleet) => fleet.system))
	for (let system = 0; system < galaxy.systemCount; system++) {
		if (galaxy.systemOwner[system]! >= 0 || distances[system]! < CLUSTER_MIN_JUMPS || asteroids({ state, system }) === 0 || fleetSystems.has(system)) continue
		if (state.voidworms.systems.includes(system)) continue
		if (surveyedOnly && surveyed({ state, system })) continue
		found.push(system)
	}
	return found
}

function distances({ state }: StateRef): Int32Array {
	const { galaxy } = state
	return GRAPH.bfs({ graph: { adjOffset: galaxy.laneAdjOffset, adjList: galaxy.laneAdjList }, sources: [...galaxy.homes], maxHops: Number.MAX_SAFE_INTEGER }).dist
}

function spawn({ state, system }: SpawnParams): void {
	for (let ship = 0; ship < C.shipsPerSite; ship++) FAUNA_SPAWN.mix({ state, system, country: COUNTRY, mix: [{ design: ADULT, count: 1 }], wanders: false })
	state.voidworms.cutholoids.push({ system, fleet: state.actors.fauna.fleets.at(-1)!.fleet })
	state.voidworms.stats.cutholoidsSpawned += 1
}

function alive({ state }: StateRef): number {
	const before = state.voidworms.cutholoids.length
	state.voidworms.cutholoids = state.voidworms.cutholoids.filter((entry) => FLEETS.find({ state, id: entry.fleet }) !== undefined)
	state.voidworms.stats.cutholoidsKilled += before - state.voidworms.cutholoids.length
	return state.voidworms.cutholoids.length
}

function pick({ state, options }: PickParams): number {
	return STATE.rng({ state }).weightedChoice(options.map((system) => ({ v: system, w: weightOf({ state, system }) }))) ?? -1
}

function place({ state }: StateRef): void {
	const wanted = Math.round(state.galaxy.systemCount * C.startFraction * TABLES.voidworms().constants[0].scaling)
	const dist = distances({ state })
	for (let count = 0; count < wanted; count++) {
		const options = candidates({ state, distances: dist, surveyedOnly: false })
		const system = pick({ state, options })
		if (system >= 0) spawn({ state, system })
	}
}

function month({ state }: StateRef): void {
	if (state.day < state.voidworms.nextCutholoidCheck) return
	state.voidworms.nextCutholoidCheck = state.day + C.respawnCheckDays
	if (alive({ state }) >= C.respawnBelow) return
	const options = candidates({ state, distances: distances({ state }), surveyedOnly: true })
	const system = pick({ state, options })
	if (system >= 0) spawn({ state, system })
}

export const VOIDWORM_CUTHOLOIDS = { place, month }
