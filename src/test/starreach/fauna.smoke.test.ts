import { beforeAll, describe, expect, it } from "vitest"
import { ACTOR_FLEETS } from "@/model/starreach/actors/fleet"
import { FAUNA_EVENTS } from "@/model/starreach/actors/fauna/events"
import { FAUNA_HOSTILITY } from "@/model/starreach/actors/fauna/hostility"
import { FAUNA_SPAWN } from "@/model/starreach/actors/fauna/spawn"
import { FAUNA_SPECIES } from "@/model/starreach/actors/fauna/species"
import { FAUNA_WANDER } from "@/model/starreach/actors/fauna/wander"
import { FAUNA } from "@/model/starreach/actors/fauna"
import { ACTOR_ROSTER } from "@/model/starreach/actors/roster"
import { COMBAT } from "@/model/starreach/combat"
import { FLEETS } from "@/model/starreach/fleets"
import { GRAPH } from "@/model/shared/graph"
import { STARREACH_GENERATION } from "@/model/starreach/generation"
import type { GameState } from "@/model/starreach/state/types"
import { TABLES } from "@/model/starreach/tables"
import { TICK } from "@/model/starreach/tick"
import { REGISTRY } from "@/model/starreach/tick/registry"

const C = TABLES.fauna().constants[0]
const LATE_PLACED = new Set(["fauna", "enclave", "caravaneer"])
const SEEDS = ["fauna-a", "fauna-b", "fauna-c", "fauna-d", "fauna-e", "fauna-f"]
let base: GameState

function fresh(): GameState {
	return structuredClone(base)
}

function make(seed: string): GameState {
	return STARREACH_GENERATION.create({ seed, shape: "spiral_2" })
}

function strength(fleet: GameState["fleets"]["fleets"][number]): number {
	return fleet.ships.reduce((total, ship) => total + ship.layers.shield + ship.layers.armor + ship.layers.hull, 0)
}

function faunaFleets(state: GameState) {
	return state.fleets.fleets.filter((fleet) => ACTOR_ROSTER.kindOf({ state, empire: fleet.empire }) === "fauna")
}

beforeAll(() => {
	REGISTRY.installAll()
	base = make("fauna-a")
}, 120_000)

describe("fauna placement", () => {
	it("places sites at the odds the templates imply, outside the empire clusters and off reserved systems", () => {
		const rates: number[] = []
		for (const seed of SEEDS) {
			const state = seed === "fauna-a" ? fresh() : make(seed)
			rates.push((state.actors.fauna.sites.length / state.galaxy.systemCount) * 1000)
			const { dist } = GRAPH.bfs({
				graph: { adjOffset: state.galaxy.laneAdjOffset, adjList: state.galaxy.laneAdjList },
				sources: Array.from(state.galaxy.homes).filter((home, empire) => !LATE_PLACED.has(ACTOR_ROSTER.kindOf({ state, empire })) && home >= 0),
				maxHops: C.empireClusterJumps,
			})
			const reserved = new Set<number>(state.actors.primitives.map((entry) => entry.system))
			for (const bypass of state.actors.bypasses) reserved.add(bypass.a).add(bypass.b)
			for (const site of state.actors.fauna.sites) {
				expect(dist[site.system]).toBeLessThan(0)
				expect(reserved.has(site.system)).toBe(false)
				expect(state.galaxy.systemOwner[site.system]).toBe(-1)
			}
		}
		const mean = rates.reduce((total, rate) => total + rate, 0) / rates.length
		expect(mean).toBeGreaterThan(40)
		expect(mean).toBeLessThan(100)
	}, 240_000)

	it("is deterministic for a fixed seed", () => {
		const again = make("fauna-a")
		expect(again.actors.fauna.sites).toEqual(base.actors.fauna.sites)
		expect(faunaFleets(again).map((fleet) => [fleet.system, fleet.ships.length])).toEqual(faunaFleets(base).map((fleet) => [fleet.system, fleet.ships.length]))
	}, 120_000)

	it("keeps one actor per species and exempts them from elimination while they hold fleets", () => {
		const state = fresh()
		const records = ACTOR_ROSTER.ofKind({ state, kind: "fauna" })
		expect(new Set(records.map((record) => record.type)).size).toBe(records.length)
		for (const record of records) expect(ACTOR_ROSTER.holdsNoTerritory({ state, empire: record.empire })).toBe(true)
		TICK.advance({ state, days: 360 })
		for (const record of records) expect(state.wars.eliminated.includes(record.empire)).toBe(false)
		expect(faunaFleets(state).length).toBeGreaterThan(0)
	}, 120_000)
})

describe("fauna hostility", () => {
	it("leaves tiyanki peaceful until provoked and lets the provocation lapse", () => {
		const state = fresh()
		const tiyanki = FAUNA_SPECIES.empireOf({ state, actor: "tiyanki" })
		const amoeba = FAUNA_SPECIES.empireOf({ state, actor: "amoeba" })
		if (tiyanki >= 0) {
			expect(COMBAT.hostile({ state, a: tiyanki, b: 0 })).toBe(false)
			FAUNA_HOSTILITY.provoke({ state, empire: 0, actor: tiyanki })
			expect(COMBAT.hostile({ state, a: tiyanki, b: 0 })).toBe(true)
			state.day += 361
			FAUNA_HOSTILITY.sync({ state })
			expect(COMBAT.hostile({ state, a: tiyanki, b: 0 })).toBe(false)
		}
		if (amoeba >= 0) expect(COMBAT.hostile({ state, a: amoeba, b: 0 })).toBe(true)
	})

	it("fights a hostile fleet that shares its system", () => {
		const state = fresh()
		const hostileAt = (system: number) => faunaFleets(state).find((fleet) => fleet.system === system && FAUNA_HOSTILITY.hostileActor({ actor: ACTOR_ROSTER.recordOf({ state, empire: fleet.empire })!.type }))
		const site = state.actors.fauna.sites.find((entry) => entry.template.startsWith("hostile") && hostileAt(entry.system) !== undefined)!
		const actorFleet = hostileAt(site.system)!
		ACTOR_FLEETS.spawn({ state, empire: 0, system: site.system, mix: [{ ship: "fallen-destroyer", count: 1 }] })
		const before = strength(actorFleet)
		TICK.advance({ state, days: 30 })
		const survivors = state.fleets.fleets.filter((fleet) => fleet.empire === 0 && fleet.system === site.system).length
		const left = FLEETS.find({ state, id: actorFleet.id })
		expect(survivors === 0 || left === undefined || strength(left) < before).toBe(true)
	}, 120_000)
})

describe("fauna movement", () => {
	it("keeps wanderers within the wander range of their home", () => {
		const state = fresh()
		TICK.advance({ state, days: 360 * 3 })
		const { galaxy } = state
		let moved = 0
		for (const record of state.actors.fauna.fleets) {
			const fleet = FLEETS.find({ state, id: record.fleet })
			if (fleet === undefined) continue
			if (!record.wanders) {
				expect(fleet.system).toBe(record.home)
				continue
			}
			const { dist } = GRAPH.bfs({ graph: { adjOffset: galaxy.laneAdjOffset, adjList: galaxy.laneAdjList }, sources: [record.home], maxHops: FAUNA_WANDER.RANGE + 4 })
			if (fleet.system !== record.home) moved += 1
			expect(dist[fleet.system]).toBeLessThanOrEqual(FAUNA_WANDER.RANGE)
		}
		expect(moved).toBeGreaterThan(0)
	}, 240_000)
})

describe("fauna growth and salvage", () => {
	it("grows drone systems and splits crystal shards on the decade pulse", () => {
		const state = fresh()
		const free = [...Array(state.galaxy.systemCount).keys()].filter((system) => FAUNA_EVENTS.valid({ state, system, need: "minerals" }))
		FAUNA_SPAWN.mix({ state, system: free[0]!, country: "drone", mix: [{ design: "ancient-mining-drone", count: 3 }], wanders: false })
		const droneBefore = FAUNA_EVENTS.occupied({ state, actor: "drone" }).length
		state.actors.fauna.nextDecade = state.day
		FAUNA_EVENTS.month({ state })
		expect(state.actors.fauna.travels.length).toBeGreaterThan(0)
		TICK.advance({ state, days: 120 })
		expect(FAUNA_EVENTS.occupied({ state, actor: "drone" }).length).toBeGreaterThan(droneBefore)
	}, 120_000)

	it("pays half the salvage of a destroyed cloud to the empire with the most ships there", () => {
		const state = fresh()
		const system = [...Array(state.galaxy.systemCount).keys()].find((id) => FAUNA_EVENTS.valid({ state, system: id, need: "minerals" }))!
		FAUNA_SPAWN.mix({ state, system, country: "cloud", mix: [{ design: "cloud-entity", count: 1 }], wanders: false })
		const record = state.actors.fauna.fleets[state.actors.fauna.fleets.length - 1]!
		const worth = record.salvage
		expect(worth).toBeGreaterThan(0)
		ACTOR_FLEETS.spawn({ state, empire: 0, system, mix: [{ ship: "fallen-destroyer", count: 1 }] })
		const energy = state.stockpiles[0]!.resources.energy
		FLEETS.remove({ state, fleet: FLEETS.find({ state, id: record.fleet })! })
		FAUNA.month({ state })
		expect(state.stockpiles[0]!.resources.energy - energy).toBeCloseTo(worth * C.salvageShare, 5)
		expect(state.actors.fauna.fleets.some((entry) => entry.fleet === record.fleet)).toBe(false)
	}, 120_000)
})
