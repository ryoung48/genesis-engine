import { afterEach, describe, expect, it } from "vitest"
import { COMBAT } from "@/model/starreach/combat"
import { DISENGAGE } from "@/model/starreach/combat/disengage"
import { FLEETS } from "@/model/starreach/fleets"
import { MODIFIERS } from "@/model/starreach/modifiers"
import type { GameState } from "@/model/starreach/state/types"
import { TABLES } from "@/model/starreach/tables"
import { REGISTRY } from "@/model/starreach/tick/registry"
import { quietGame, spawnShips, unlockHulls } from "@/test/starreach/fleets-fixture"

const SHIPS_TABLE = TABLES.ships()
const C = SHIPS_TABLE.constants[0]

function arena(): { state: GameState; system: number } {
	const state = quietGame({ seed: "behaviors-1", sources: [] })
	for (const empire of [0, 1]) unlockHulls({ state, empire })
	state.fleets.fleets = []
	COMBAT.setHostile({ state, a: 0, b: 1, hostile: true })
	return { state, system: state.galaxy.systemOwner.findIndex((owner) => owner === -1) }
}

describe("starreach ship behaviors and disengage", () => {
	afterEach(() => {
		REGISTRY.install({ domains: [] })
	})

	it("reads the disengage defines and per-hull chances from the files", () => {
		expect(C).toEqual({ disengageBaseChance: 0.75, disengageMaxChance: 0.5, disengageHealthThreshold: 0.5, disengageFriendlyMult: 1.25 })
		const byHull = Object.fromEntries(SHIPS_TABLE.hulls.map((row) => [row.id, row.disengage]))
		expect(byHull).toMatchObject({ corvette: 1, frigate: 1, destroyer: 1.5, cruiser: 1.5, battleship: 1.25, titan: 1.25, colossus: 0, juggernaut: 0 })
	})

	it("maps computer roles to the behavior files", () => {
		const by = (role: string) => SHIPS_TABLE.computers.find((row) => row.role === role)!
		expect([by("swarm").range, by("swarm").kites]).toEqual(["min", false])
		expect([by("picket").range, by("picket").kites]).toEqual(["median", false])
		expect([by("line").range, by("line").kites]).toEqual(["median", false])
		expect([by("artillery").range, by("artillery").kites]).toEqual(["max", true])
		expect([by("carrier").range, by("carrier").kites, by("carrier").craftRange]).toEqual(["max", true, true])
		expect([by("torpedo").range, by("torpedo").rangeValue]).toEqual(["fixed", 10])
	})

	it("disengage chance scales with damage below the health threshold, hull, friendly ground and modifiers", () => {
		const { state, system } = arena()
		const ship = spawnShips({ state, empire: 0, system, kind: "corvette", count: 1 }).ships[0]!
		const max = ship.max.armor + ship.max.hull
		const base = { ship, hull: 1, mods: {}, starReduction: 0, friendly: false }
		ship.layers.armor = 0
		ship.layers.hull = max * 0.2 - ship.max.armor * 0
		const lost = 0.1
		const before = max * 0.3 + (ship.layers.hull + ship.layers.armor - max * 0.2)
		ship.layers.hull = before - max * lost
		const single = Math.min(C.disengageMaxChance, (C.disengageBaseChance * lost) / C.disengageHealthThreshold)
		expect(DISENGAGE.chance({ ...base, before })).toBeCloseTo(single, 9)
		expect(DISENGAGE.chance({ ...base, hull: 1.5, before })).toBeCloseTo(single * 1.5, 9)
		expect(DISENGAGE.chance({ ...base, friendly: true, before })).toBeCloseTo(single * C.disengageFriendlyMult, 9)
		expect(DISENGAGE.chance({ ...base, mods: { "ship-disengage-chance": -0.5 }, before })).toBeCloseTo(single * 0.5, 9)
		expect(DISENGAGE.chance({ ...base, mods: { "ship-disengage": -1 }, before })).toBe(0)
		expect(DISENGAGE.chance({ ...base, starReduction: -0.5, before })).toBeCloseTo(single * 0.5, 9)
		expect(DISENGAGE.chance({ ...base, mods: { "ship-disengage-opportunities": 1 }, before })).toBeCloseTo(1 - (1 - single) ** 2, 9)
		expect(DISENGAGE.chance({ ...base, before: max * 0.5 })).toBe(0)
		ship.layers.hull = max * 0.01
		expect(DISENGAGE.chance({ ...base, before: max * 0.45 })).toBeCloseTo(C.disengageMaxChance, 9)
	})

	it("a failing ship splits off toward the nearest owned system and leaves the fight", () => {
		const { state, system } = arena()
		const squadron = spawnShips({ state, empire: 0, system, kind: "corvette", count: 3 })
		spawnShips({ state, empire: 1, system, kind: "cruiser", count: 1 })
		const [failing, ...steady] = squadron.ships
		for (const ship of squadron.ships) ship.layers = { shield: 0, armor: 0, hull: ship.max.hull * 0.2 }
		const before = new Map([[failing!, { fleet: squadron, health: (failing!.max.armor + failing!.max.hull) * 0.3 }]])
		const retreats = DISENGAGE.pick({ state, before, modsOf: () => ({}), rng: { uniform: () => 0 } })
		expect(retreats.map((entry) => entry.ships)).toEqual([[failing]])
		DISENGAGE.withdraw({ state, retreats })
		expect(squadron.ships).toEqual(steady)
		const leaving = state.fleets.fleets.find((fleet) => fleet.ships.includes(failing!))!
		expect(leaving).not.toBe(squadron)
		expect(leaving.travelLeft).toBeGreaterThan(0)
		expect(state.galaxy.systemOwner[leaving.route[leaving.route.length - 1]!.system]).toBe(0)
		COMBAT.day({ state })
		expect(failing!.layers.hull).toBe(failing!.max.hull * 0.2)
		const whole = DISENGAGE.pick({ state, before: new Map(steady.map((ship) => [ship, { fleet: squadron, health: (ship.max.armor + ship.max.hull) * 0.45 }])), modsOf: () => ({}), rng: { uniform: () => 0 } })
		DISENGAGE.withdraw({ state, retreats: whole })
		expect(squadron.travelLeft).toBeGreaterThan(0)
		expect(FLEETS.find({ state, id: squadron.id })).toBe(squadron)
	})

	it("a ship that kites is skipped by shooters out of range while a chaseable target exists", () => {
		const { state, system } = arena()
		spawnShips({ state, empire: 0, system, kind: "corvette", count: 1 })
		const kiter = spawnShips({ state, empire: 1, system, kind: "cruiser", count: 1 }).ships[0]!
		const brawler = spawnShips({ state, empire: 1, system, kind: "corvette", count: 1 }).ships[0]!
		for (const [ship, hold, kites] of [[kiter, 4000, true], [brawler, 3000, false]] as const) {
			const { stats } = state.designs[1]!.designs[ship.design]!
			stats.holdRange = hold
			stats.kites = kites
			ship.layers = { shield: 0, armor: 0, hull: 1e9 }
		}
		COMBAT.day({ state })
		expect(kiter.layers.hull).toBe(1e9)
		expect(brawler.layers.hull).toBeLessThan(1e9)
	})

	it("energy shortage stages carry the file disengage ladder once, with no flat deficit modifier on top", () => {
		const { state } = arena()
		const quiet = MODIFIERS.of({ state, scope: { kind: "empire", empire: 0 } })
		const ladder = [-0.1, -0.25, -0.5, -0.75]
		for (const [stage, penalty] of ladder.entries()) {
			state.shortages.active = [{ empire: 0, resource: "energy", progress: stage * 25 + 10, approach: "do-nothing", start: state.day, peak: stage * 25 + 10 }]
			const mods = MODIFIERS.of({ state, scope: { kind: "empire", empire: 0 } })
			expect(mods["ship-disengage-chance"]).toBeCloseTo(penalty, 9)
			expect((mods["weapon-damage"] ?? 0) - (quiet["weapon-damage"] ?? 0)).toBeCloseTo(-0.2 * (stage + 1), 9)
			expect((mods["ship-speed"] ?? 0) - (quiet["ship-speed"] ?? 0)).toBeCloseTo(-0.2 * (stage + 1), 9)
		}
		state.shortages.active = [{ empire: 0, resource: "alloys", progress: 80, approach: "do-nothing", start: state.day, peak: 80 }]
		const alloys = MODIFIERS.of({ state, scope: { kind: "empire", empire: 0 } })
		expect((alloys["ship-armor"] ?? 0) - (quiet["ship-armor"] ?? 0)).toBeCloseTo(-0.99, 9)
		expect((alloys["ship-fire-rate"] ?? 0) - (quiet["ship-fire-rate"] ?? 0)).toBeCloseTo(-0.99, 9)
		expect((alloys["ship-upkeep:energy"] ?? 0) - (quiet["ship-upkeep:energy"] ?? 0)).toBeCloseTo(0.3, 9)
	})
})
