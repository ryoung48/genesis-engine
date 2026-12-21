import { mkdirSync, writeFileSync } from "node:fs"
import { afterEach, describe, expect, it } from "vitest"
import { GRAPH } from "@/model/shared/graph"
import { BIO_SET } from "@/model/starreach/bio-ships/set" // M35
import { COMMANDS } from "@/model/starreach/commands"
import { DESIGNER } from "@/model/starreach/designs"
import { ECONOMY } from "@/model/starreach/economy"
import { RESOURCE_STOCK } from "@/model/starreach/economy/resources"
import { FLEETS } from "@/model/starreach/fleets"
import { SHIPS } from "@/model/starreach/fleets/ships"
import { TRAVEL } from "@/model/starreach/fleets/travel"
import type { Mover } from "@/model/starreach/fleets/travel/types"
import type { Fleet } from "@/model/starreach/fleets/types"
import { SHIPYARDS } from "@/model/starreach/fleets/yards"
import { MODIFIERS } from "@/model/starreach/modifiers"
import type { ModifierSource } from "@/model/starreach/modifiers/types"
import type { GameState } from "@/model/starreach/state/types"
import { TICK } from "@/model/starreach/tick"
import { REGISTRY } from "@/model/starreach/tick/registry"
import { quietGame, restore, spawnShips, unlockHulls } from "@/test/starreach/fleets-fixture"

const SEED = "yards-1"
const EMPIRE = 0
const STATS: Record<string, unknown> = {}

function game(sources: ModifierSource[] = []): GameState {
	const state = quietGame({ seed: SEED, sources })
	for (const leader of state.leaders[EMPIRE]!.roster) leader.traits = []
	return state
}

function build(state: GameState, ship: "corvette" | "destroyer" | "survey" | "construction" | "colony") {
	return { kind: "build-ship", empire: EMPIRE, yard: SHIPYARDS.yardOf({ state, empire: EMPIRE }), ship } as const
}

function farSystem({ state, hops }: { state: GameState; hops: number }): number {
	const { galaxy } = state
	const { dist } = GRAPH.bfs({ graph: { adjOffset: galaxy.laneAdjOffset, adjList: galaxy.laneAdjList }, sources: [galaxy.homes[EMPIRE]!], maxHops: hops })
	return dist.findIndex((value) => value === hops)
}

function pathDays({ state, path, mover }: { state: GameState; path: number[]; mover: Mover }): number {
	let days = 0
	let from = mover.start
	for (let i = 0; i < path.length - 1; i++) {
		days += TRAVEL.leg({ state, system: path[i]!, mover, from, next: path[i + 1]! }).total
		from = TRAVEL.entry({ state, system: path[i + 1]!, previous: path[i]! })
	}
	return days
}

function ownFleets(state: GameState, role: Fleet["role"]): Fleet[] {
	return FLEETS.ofRole({ state, empire: EMPIRE, role })
}

describe("starreach shipyards and fleets", () => {
	afterEach(() => {
		REGISTRY.install({ domains: [] })
	})

	it("every empire starts with a yard at home, 3 tier-1 corvettes, 1 survey ship and 1 construction ship", () => {
		const state = game()
		state.galaxy.homes.slice(0, state.galaxy.homes.length - state.actors.records.length).forEach((home, empire) => {
			if (BIO_SET.uses({ state, empire })) return // M35 bio empires start on maulers (bio-ships.smoke.test.ts)
			expect(state.fleets.yards.filter((yard) => yard.empire === empire).map((yard) => yard.system)).toEqual([home])
			const fleets = state.fleets.fleets.filter((fleet) => fleet.empire === empire)
			expect(fleets.map((fleet) => [fleet.role, fleet.ships.length]).sort()).toEqual([
				["construction", 1],
				["military", 3],
				["survey", 1],
			])
			const corvette = fleets.find((fleet) => fleet.role === "military")!.ships[0]!
			const design = DESIGNER.current({ state, empire, hull: "corvette" })!
			expect(corvette.design).toBe(design.id)
			expect(design.weapons.reduce((sum, weapon) => sum + weapon.count, 0)).toBe(3)
			for (const weapon of design.weapons) expect(weapon.component).toMatch(/-1$/)
			const mods = MODIFIERS.of({ state, scope: { kind: "empire", empire } })
			const all = 1 + (mods["ship-upkeep"] ?? 0)
			expect(state.stockpiles[empire]!.shipUpkeep.energy).toBeCloseTo((3 * (1 + (mods["ship-upkeep:energy"] ?? 0)) + 0.5 + 0.5) * all, 9)
			expect(state.stockpiles[empire]!.shipUpkeep.alloys).toBeCloseTo(3 * 0.5 * all * (1 + (mods["ship-upkeep:alloys"] ?? 0)), 9)
		})
		STATS.start = { upkeepEnergy: state.stockpiles[EMPIRE]!.shipUpkeep.energy, upkeepAlloys: state.stockpiles[EMPIRE]!.shipUpkeep.alloys }
	})

	it("a corvette costs its design's alloys, finishes on day 60, and its upkeep reaches the monthly economy", () => {
		const state = game()
		const design = DESIGNER.current({ state, empire: EMPIRE, hull: "corvette" })!
		const alloys = state.stockpiles[EMPIRE]!.resources.alloys
		expect(COMMANDS.apply({ state, command: build(state, "corvette") })).toEqual({ accepted: true })
		expect(state.stockpiles[EMPIRE]!.resources.alloys).toBeCloseTo(alloys - design.stats.cost.alloys!, 9)
		const fleets = state.fleets.fleets.length
		TICK.advance({ state, days: 59 })
		expect(state.fleets.fleets.length).toBe(fleets)
		TICK.advance({ state, days: 1 })
		expect(state.day).toBe(60)
		expect(state.fleets.fleets.length).toBe(fleets + 1)
		const built = state.fleets.fleets[state.fleets.fleets.length - 1]!
		expect(built).toMatchObject({ empire: EMPIRE, role: "military", system: state.galaxy.homes[EMPIRE]! })
		expect(state.stockpiles[EMPIRE]!.shipUpkeep.energy).toBeCloseTo(5, 9)
		expect(state.stockpiles[EMPIRE]!.shipUpkeep.alloys).toBeCloseTo(2, 9)
		const without = restore(state)
		without.stockpiles[EMPIRE]!.shipUpkeep = RESOURCE_STOCK.zero()
		ECONOMY.month({ state })
		ECONOMY.month({ state: without })
		expect(without.stockpiles[EMPIRE]!.net.energy - state.stockpiles[EMPIRE]!.net.energy).toBeCloseTo(5, 6)
		expect(without.stockpiles[EMPIRE]!.net.alloys - state.stockpiles[EMPIRE]!.net.alloys).toBeCloseTo(2, 6)
		expect(state.fleets.yards[0]!.alloysSpent).toBeCloseTo(design.stats.cost.alloys!, 9)
		STATS.corvette = { buildDays: design.stats.buildDays, alloys: design.stats.cost.alloys }
	})

	it("one queue builds in order, holds 5 orders, and rejects locked hulls and unaffordable orders", () => {
		const state = game()
		state.stockpiles[EMPIRE]!.resources.alloys = 10000
		expect(COMMANDS.validate({ state, command: build(state, "destroyer") })).toEqual({ accepted: false, reason: "not-buildable" })
		expect(COMMANDS.apply({ state, command: build(state, "survey") })).toEqual({ accepted: true })
		expect(COMMANDS.apply({ state, command: build(state, "corvette") })).toEqual({ accepted: true })
		for (let order = 2; order < SHIPYARDS.QUEUE_LIMIT; order++) COMMANDS.apply({ state, command: build(state, "construction") })
		expect(COMMANDS.validate({ state, command: build(state, "construction") })).toEqual({ accepted: false, reason: "queue-full" })
		const surveyShips = ownFleets(state, "survey").length
		TICK.advance({ state, days: 60 })
		expect(ownFleets(state, "survey").length).toBe(surveyShips + 1)
		expect(ownFleets(state, "military").length).toBe(1)
		TICK.advance({ state, days: 60 })
		expect(ownFleets(state, "military").length).toBe(2)
		expect(state.fleets.yards[0]!.orders.length).toBe(SHIPYARDS.QUEUE_LIMIT - 2)
		state.stockpiles[EMPIRE]!.resources.alloys = 1
		expect(COMMANDS.validate({ state, command: build(state, "construction") })).toEqual({ accepted: false, reason: "unaffordable" })
		expect(COMMANDS.validate({ state, command: { ...build(state, "construction"), empire: 99 } })).toEqual({ accepted: false, reason: "invalid-empire" })
		expect(COMMANDS.validate({ state, command: { ...build(state, "construction"), empire: 1 } })).toEqual({ accepted: false, reason: "not-owner" })
		expect(COMMANDS.validate({ state, command: { ...build(state, "construction"), yard: 99 } })).toEqual({ accepted: false, reason: "unknown-yard" })
		unlockHulls({ state, empire: EMPIRE })
		state.stockpiles[EMPIRE]!.resources.alloys = 10000
		state.fleets.yards[0]!.orders = []
		expect(COMMANDS.apply({ state, command: build(state, "destroyer") })).toEqual({ accepted: true })
		expect(state.fleets.yards[0]!.orders[0]!.remaining).toBe(DESIGNER.current({ state, empire: EMPIRE, hull: "destroyer" })!.stats.buildDays)
	})

	it("ship-cost, ship-hull, ship-armor and ship-shield sources apply when a ship is built", () => {
		const source: ModifierSource = ({ scope }) => (scope.kind === "empire" ? { "ship-cost": -0.2, "ship-hull": 0.5, "ship-armor": 0.25, "ship-shield": 0.1 } : {})
		const plain = game()
		const base = MODIFIERS.of({ state: plain, scope: { kind: "empire", empire: EMPIRE } })
		const design = DESIGNER.current({ state: plain, empire: EMPIRE, hull: "corvette" })!
		const flat = SHIPS.spec({ state: plain, empire: EMPIRE, kind: "corvette", design: design.id })
		const boosted = game([source])
		const mods = MODIFIERS.of({ state: boosted, scope: { kind: "empire", empire: EMPIRE } })
		const tuned = SHIPS.spec({ state: boosted, empire: EMPIRE, kind: "corvette", design: design.id })
		expect(tuned.cost.alloys! / flat.cost.alloys!).toBeCloseTo((1 + mods["ship-cost"]!) / (1 + (base["ship-cost"] ?? 0)), 9)
		expect(tuned.max.hull).toBeGreaterThan(flat.max.hull * 1.4)
		expect(tuned.max.armor).toBeGreaterThan(flat.max.armor * 1.2)
		expect(tuned.max.shield).toBeGreaterThan(flat.max.shield * 1.05)
	})

	it("fleet travel time is the sum of lane days along a fewest-hops path and the fleet arrives that day", () => {
		const state = game()
		const home = state.galaxy.homes[EMPIRE]!
		const target = farSystem({ state, hops: 4 })
		const fleet = ownFleets(state, "military")[0]!
		const speed = FLEETS.speedOf({ state, fleet })
		const mover = FLEETS.moverOf({ state, fleet })
		const found = FLEETS.route({ state, from: home, to: target, mover })!
		const { galaxy } = state
		const { dist } = GRAPH.bfs({ graph: { adjOffset: galaxy.laneAdjOffset, adjList: galaxy.laneAdjList }, sources: [home], maxHops: 8 })
		expect(found.path.length - 1).toBe(dist[target])
		expect(found.days).toBe(pathDays({ state, path: found.path, mover }))
		expect(speed).toBe(160)
		expect(COMMANDS.apply({ state, command: { kind: "move-fleet", empire: EMPIRE, fleet: fleet.id, stops: [target] } })).toEqual({ accepted: true })
		TICK.advance({ state, days: found.days - 1 })
		expect(fleet.system).not.toBe(target)
		TICK.advance({ state, days: 1 })
		expect(fleet.system).toBe(target)
		expect(fleet.route).toEqual([])
		expect(fleet.travelLeft).toBe(0)
		const slow = ownFleets(state, "construction")[0]!
		const colony = spawnShips({ state, empire: EMPIRE, system: home, kind: "colony", count: 1 })
		expect(FLEETS.speedOf({ state, fleet: slow })).toBe(140)
		expect(FLEETS.speedOf({ state, fleet: colony })).toBe(80)
		const cross = (speed: number) => TRAVEL.crossingDays({ state, system: home, mover: { ...mover, speed }, from: mover.start, to: TRAVEL.edge({ state, system: home, toward: found.path[1]! }) })
		expect(cross(80) / cross(160)).toBeCloseTo(2, 9)
		const leg = (speed: number) => TRAVEL.leg({ state, system: home, mover: { ...mover, speed }, from: mover.start, next: found.path[1]! }).total
		STATS.travel = { hops: dist[target], days: found.days, corvetteSpeed: speed, legDaysAt160: leg(160), legDaysAt80: leg(80), windup: mover.windup }
	})

	it("leaving a neutron star or binary-2 system halves the sublight speed there", () => {
		const state = game()
		const home = state.galaxy.homes[EMPIRE]!
		const fleet = ownFleets(state, "military")[0]!
		const mover = FLEETS.moverOf({ state, fleet })
		const next = FLEETS.route({ state, from: home, to: farSystem({ state, hops: 1 }), mover })!.path[1]!
		const cross = () => TRAVEL.crossingDays({ state, system: home, mover, from: mover.start, to: TRAVEL.edge({ state, system: home, toward: next }) })
		const normal = cross()
		for (const starClass of ["neutron-star", "binary-2"]) {
			state.worlds.systems.starClass[home] = starClass
			expect(cross()).toBeCloseTo(2 * normal, 9)
		}
		state.worlds.systems.starClass[home] = "pulsar"
		expect(cross()).toBeCloseTo(normal, 9)
	})

	it("a merged fleet moves at its slowest ship, and merge and split enforce their rules", () => {
		const state = game()
		unlockHulls({ state, empire: EMPIRE })
		const home = state.galaxy.homes[EMPIRE]!
		const start = ownFleets(state, "military")[0]!
		const cruiser = spawnShips({ state, empire: EMPIRE, system: home, kind: "cruiser", count: 1 })
		const merge = (into: number, from: number) => ({ kind: "merge-fleet", empire: EMPIRE, into, from }) as const
		const survey = ownFleets(state, "survey")[0]!
		expect(COMMANDS.validate({ state, command: merge(start.id, start.id) })).toEqual({ accepted: false, reason: "same-fleet" })
		expect(COMMANDS.validate({ state, command: merge(start.id, survey.id) })).toEqual({ accepted: false, reason: "not-military" })
		expect(COMMANDS.validate({ state, command: merge(start.id, 9999) })).toEqual({ accepted: false, reason: "unknown-fleet" })
		const foreign = state.fleets.fleets.find((fleet) => fleet.empire === 1 && fleet.role === "military")!
		expect(COMMANDS.validate({ state, command: merge(start.id, foreign.id) })).toEqual({ accepted: false, reason: "not-owner" })
		const away = spawnShips({ state, empire: EMPIRE, system: farSystem({ state, hops: 1 }), kind: "corvette", count: 1 })
		expect(COMMANDS.validate({ state, command: merge(start.id, away.id) })).toEqual({ accepted: false, reason: "different-systems" })
		cruiser.travelLeft = 3
		expect(COMMANDS.validate({ state, command: merge(start.id, cruiser.id) })).toEqual({ accepted: false, reason: "in-transit" })
		cruiser.travelLeft = 0
		expect(COMMANDS.apply({ state, command: merge(start.id, cruiser.id) })).toEqual({ accepted: true })
		expect(FLEETS.find({ state, id: cruiser.id })).toBeUndefined()
		expect(start.ships.length).toBe(4)
		expect(FLEETS.speedOf({ state, fleet: start })).toBe(120)

		const target = farSystem({ state, hops: 3 })
		const days = FLEETS.etaDays({ state, fleet: start, to: target })
		COMMANDS.apply({ state, command: { kind: "move-fleet", empire: EMPIRE, fleet: start.id, stops: [target] } })
		TICK.advance({ state, days: days - 1 })
		expect(start.system).not.toBe(target)
		TICK.advance({ state, days: 1 })
		expect(start.system).toBe(target)

		const split = (ships: number[]) => ({ kind: "split-fleet", empire: EMPIRE, fleet: start.id, ships }) as const
		const ids = start.ships.map((ship) => ship.id)
		expect(COMMANDS.validate({ state, command: split([]) })).toEqual({ accepted: false, reason: "empty-split" })
		expect(COMMANDS.validate({ state, command: split(ids) })).toEqual({ accepted: false, reason: "empty-split" })
		expect(COMMANDS.validate({ state, command: split([123456]) })).toEqual({ accepted: false, reason: "unknown-ship" })
		expect(COMMANDS.validate({ state, command: { ...split([ids[0]!]), fleet: survey.id } })).toEqual({ accepted: false, reason: "not-military" })
		const fleets = state.fleets.fleets.length
		expect(COMMANDS.apply({ state, command: split([ids[3]!]) })).toEqual({ accepted: true })
		expect(state.fleets.fleets.length).toBe(fleets + 1)
		const detached = state.fleets.fleets[state.fleets.fleets.length - 1]!
		expect(detached.ships.map((ship) => ship.id)).toEqual([ids[3]])
		expect(detached.system).toBe(target)
		expect(start.ships.length).toBe(3)
		expect(FLEETS.speedOf({ state, fleet: start })).toBe(160)
	})

	it("move-fleet rejects unknown fleets, foreign fleets, empty and bad stops, and a mid-lane order finishes the lane first", () => {
		const state = game()
		const fleet = ownFleets(state, "military")[0]!
		const move = (stops: number[], id = fleet.id, empire = EMPIRE) => ({ kind: "move-fleet", empire, fleet: id, stops }) as const
		expect(COMMANDS.validate({ state, command: move([]) })).toEqual({ accepted: false, reason: "no-stops" })
		expect(COMMANDS.validate({ state, command: move([-1]) })).toEqual({ accepted: false, reason: "unknown-system" })
		expect(COMMANDS.validate({ state, command: move([1], 9999) })).toEqual({ accepted: false, reason: "unknown-fleet" })
		expect(COMMANDS.validate({ state, command: move([1], fleet.id, 1) })).toEqual({ accepted: false, reason: "not-owner" })
		expect(COMMANDS.validate({ state, command: move([1], fleet.id, 99) })).toEqual({ accepted: false, reason: "invalid-empire" })
		const far = farSystem({ state, hops: 3 })
		const path = FLEETS.route({ state, from: fleet.system, to: far, mover: FLEETS.moverOf({ state, fleet }) })!.path
		COMMANDS.apply({ state, command: move([far]) })
		TICK.advance({ state, days: 1 })
		expect(fleet.travelLeft).toBeGreaterThan(0)
		const committed = fleet.route[0]!.system
		expect(committed).toBe(path[1])
		COMMANDS.apply({ state, command: move([state.galaxy.homes[EMPIRE]!]) })
		expect(fleet.route[0]!.system).toBe(committed)
		const copy = restore(state)
		expect(copy.fleets).toEqual(state.fleets)
		TICK.advance({ state, days: FLEETS.etaDays({ state, fleet, to: state.galaxy.homes[EMPIRE]! }) })
		expect(fleet.system).toBe(state.galaxy.homes[EMPIRE]!)
		expect(fleet.route).toEqual([])
		mkdirSync("stats/starreach", { recursive: true })
		writeFileSync("stats/starreach/fleets.json", JSON.stringify(STATS, null, 2))
	})
})
