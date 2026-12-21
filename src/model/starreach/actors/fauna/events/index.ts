import { GRAPH } from "@/model/shared/graph"
import { BODIES } from "@/model/starreach/generation/bodies"
import { FAUNA_SPAWN } from "@/model/starreach/actors/fauna/spawn"
import { FAUNA_SPECIES } from "@/model/starreach/actors/fauna/species"
import type { ArrivalParams, DestinationParams, DispatchParams, Need, OccupiedParams, SurveyedParams, ValidParams } from "@/model/starreach/actors/fauna/events/types"
import type { StateRef } from "@/model/starreach/actors/fauna/types"
import { ACTOR_ROSTER } from "@/model/starreach/actors/roster"
import { FLEETS } from "@/model/starreach/fleets"
import { PROGRESSION } from "@/model/starreach/leaders/progression"
import { STATE } from "@/model/starreach/state"
import { TABLES } from "@/model/starreach/tables"

const C = TABLES.fauna().constants[0]
const CLASSES = new Map(TABLES.fauna().shipClasses.map((row) => [row.id, row]))
const TEMPLATES = new Map(TABLES.fauna().templates.map((row) => [row.id, row]))
const EXPANSIONS = new Map(TABLES.fauna().expansionFleets.map((row) => [row.id, row.ships]))
const SHARDLING = TABLES.fauna().shardling
const EXPANSION_SHIP = "ancient-mining-drone"
const COUNTRY_OF = { mining: "drone", aggressive: "drone", shard: "crystal" } as const
const ASTEROID_CLASSES = new Set(TABLES.planetClasses().classes.filter((row) => row.isAsteroid).map((row) => row.id))
const BLACK_HOLE = "black-hole"

function hasFauna({ state, system }: SurveyedParams): boolean {
	return state.fleets.fleets.some((fleet) => fleet.system === system && ACTOR_ROSTER.kindOf({ state, empire: fleet.empire }) === "fauna")
}

function occupied({ state, actor }: OccupiedParams): number[] {
	const empire = FAUNA_SPECIES.empireOf({ state, actor })
	if (empire < 0) return []
	return [...new Set(state.fleets.fleets.filter((fleet) => fleet.empire === empire && fleet.role === "military").map((fleet) => fleet.system))]
}

function usable({ state, body, need }: { state: ValidParams["state"]; body: number; need: Need }): boolean {
	if (BODIES.isStar({ state, body })) return false
	return need === "minerals" || ASTEROID_CLASSES.has(state.worlds.bodies.classId[body]!)
}

function valid({ state, system, need }: ValidParams): boolean {
	if (state.galaxy.systemOwner[system] !== -1 || state.worlds.systems.starClass[system] === BLACK_HOLE || hasFauna({ state, system })) return false
	if (state.actors.fauna.travels.some((travel) => travel.to === system) || state.actors.primitives.some((entry) => entry.system === system)) return false
	if (state.actors.bypasses.some((entry) => entry.a === system || entry.b === system)) return false
	return BODIES.ofSystem({ state, system }).some((body) => usable({ state, body, need }))
}

function destination({ state, from, need, maxJumps }: DestinationParams): number {
	const rng = STATE.rng({ state })
	const { galaxy } = state
	const { dist } = GRAPH.bfs({ graph: { adjOffset: galaxy.laneAdjOffset, adjList: galaxy.laneAdjList }, sources: [from], maxHops: maxJumps })
	const all = [...Array(galaxy.systemCount).keys()].filter((system) => valid({ state, system, need }))
	const near = all.filter((system) => dist[system]! >= 1)
	if (near.length === 0) return all.length === 0 ? -1 : rng.choice(all)
	const closest = Math.min(...near.map((system) => dist[system]!))
	return rng.choice(near.filter((system) => dist[system] === closest))
}

function dispatch({ state, from, kind }: DispatchParams): void {
	const shard = kind === "shard"
	const to = destination({ state, from, need: shard ? "asteroid" : "minerals", maxJumps: shard ? C.splitMaxJumps : C.expansionMaxJumps })
	if (to < 0) return
	const speed = CLASSES.get(shard ? SHARDLING[0]!.design : EXPANSION_SHIP)!.speed
	const wait = C.expansionWaitDays + STATE.rng({ state }).randint(0, C.expansionWaitRandomDays)
	state.actors.fauna.travels.push({ kind, to, arrive: state.day + wait + Math.max(0, FLEETS.travelDays({ state, from, to, speed })) })
}

function settle({ state, travel }: ArrivalParams): void {
	const ships = travel.kind === "shard" ? SHARDLING : EXPANSIONS.get(travel.kind)!
	if (travel.kind === "shard") state.actors.fauna.crystalsSplit += 1
	FAUNA_SPAWN.mix({ state, system: travel.to, country: COUNTRY_OF[travel.kind], mix: ships, wanders: false })
}

function arrive({ state, travel }: ArrivalParams): void {
	const { fauna } = state.actors
	fauna.travels = fauna.travels.filter((entry) => entry !== travel)
	const shard = travel.kind === "shard"
	if (valid({ state, system: travel.to, need: shard ? "asteroid" : "minerals" })) return settle({ state, travel })
	dispatch({ state, from: travel.to, kind: travel.kind })
}

function pulse({ state }: StateRef): void {
	const rng = STATE.rng({ state })
	const years = state.day / PROGRESSION.DAYS_PER_YEAR
	const kinds = (["mining", "aggressive"] as const).filter((kind) => (kind === "mining" ? years < state.actors.endGameStart : years > state.actors.midGameStart))
	const drones = occupied({ state, actor: "drone" })
	for (const kind of kinds) {
		for (let count = 0; drones.length > 0 && count < C.expansionsPerPulse; count++) dispatch({ state, from: rng.choice(drones), kind })
	}
	const crystals = occupied({ state, actor: "crystal" })
	if (crystals.length > 0 && state.actors.fauna.crystalsSplit <= C.splitMax) dispatch({ state, from: rng.choice(crystals), kind: "shard" })
}

function observed({ state, system }: SurveyedParams): boolean {
	const count = state.galaxy.systemCount
	for (let empire = 0; empire < state.galaxy.homes.length; empire++) {
		const kind = ACTOR_ROSTER.kindOf({ state, empire })
		if ((kind === "regular" || kind === "awakened") && state.knowledge.surveyed[empire * count + system] === 1) return true
	}
	return false
}

function respawn({ state }: StateRef): void {
	const rng = STATE.rng({ state })
	for (const row of TABLES.fauna().respawns) {
		const actor = FAUNA_SPECIES.country({ country: row.fleets[0]!.country }).actor
		const empire = FAUNA_SPECIES.empireOf({ state, actor })
		const options = state.actors.fauna.sites.filter((site) => {
			if (!TEMPLATES.get(site.template)!.flags.includes(row.flag) || observed({ state, system: site.system })) return false
			return !state.fleets.fleets.some((fleet) => fleet.system === site.system && fleet.empire === empire)
		})
		if (options.length === 0) continue
		const site = rng.choice(options)
		for (const fleet of row.fleets) FAUNA_SPAWN.fleet({ state, system: site.system, row: fleet })
	}
}

function month({ state }: StateRef): void {
	const { fauna } = state.actors
	for (const travel of fauna.travels.filter((entry) => entry.arrive <= state.day)) arrive({ state, travel })
	while (state.day >= fauna.nextDecade) {
		pulse({ state })
		respawn({ state })
		fauna.nextDecade += C.decadeDays
	}
}

export const FAUNA_EVENTS = { occupied, valid, destination, month }
