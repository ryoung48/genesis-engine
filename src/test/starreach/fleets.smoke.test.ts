import { mkdirSync, writeFileSync } from "node:fs"
import { afterEach, describe, expect, it } from "vitest"
import { CRAFT } from "@/model/starreach/combat/craft"
import { SHIP_RANKS } from "@/model/starreach/combat/ranks"
import { COMBAT } from "@/model/starreach/combat"
import type { Hit } from "@/model/starreach/combat/types"
import { DESIGNER } from "@/model/starreach/designs"
import { COMPONENTS } from "@/model/starreach/designs/components"
import { COUNTER } from "@/model/starreach/designs/counter"
import type { WeaponGroup } from "@/model/starreach/designs/stats/types"
import type { DefenseProfile } from "@/model/starreach/designs/counter/types"
import { COMMAND_LIMIT } from "@/model/starreach/fleets/command-limit"
import { COMMANDS } from "@/model/starreach/commands"
import { FLEETS } from "@/model/starreach/fleets"
import { HULL_LIMITS } from "@/model/starreach/fleets/hull-limits"
import { SHIPYARDS } from "@/model/starreach/fleets/yards"
import { STARBASE_RECORDS } from "@/model/starreach/starbases/records"
import type { GameState } from "@/model/starreach/state/types"
import { TABLES } from "@/model/starreach/tables"
import { REGISTRY } from "@/model/starreach/tick/registry"
import { battleline, quietGame, spawnShips } from "@/test/starreach/fleets-fixture"
import type { ModifierSource } from "@/model/starreach/modifiers/types"

const SEED = "fleets-1"
const STATS: Record<string, unknown> = {}
const EVERYTHING = TABLES.technology().techs.map((tech) => tech.id)
const SHIELD_HEAVY: DefenseProfile = { shield: 900, armor: 60, hull: 600, guided: 0, samples: 5 }
const ARMOR_HEAVY: DefenseProfile = { shield: 40, armor: 1200, hull: 600, guided: 0, samples: 5 }
const PLASMA_CASE: DefenseProfile = { shield: 0, armor: 3000, hull: 200, guided: 0, samples: 5 }
const GUIDED_HEAVY: DefenseProfile = { shield: 300, armor: 300, hull: 600, guided: 0.8, samples: 5 }

function armed({ extra }: { extra: ModifierSource[] }): { state: GameState; system: number } {
	const state = quietGame({ seed: SEED, sources: extra })
	state.techs[0] = [...new Set([...state.techs[0]!, ...EVERYTHING])]
	state.techs[1] = [...state.techs[0]!]
	for (const empire of [0, 1]) {
		for (const resource of Object.keys(state.stockpiles[empire]!.resources)) state.stockpiles[empire]!.resources[resource as "alloys"] = 1e6
		DESIGNER.refresh({ state, empire })
	}
	state.fleets.fleets = []
	return { state, system: state.galaxy.systemOwner.findIndex((owner) => owner === -1) }
}

function shape({ state, profile }: { state: GameState; profile: DefenseProfile }): Record<string, unknown> {
	state.composition.profiles[0] = profile
	battleline({ state })
	const out: Record<string, unknown> = {}
	for (const hull of ["corvette", "destroyer", "cruiser", "battleship", "titan", "juggernaut"] as const) {
		const design = DESIGNER.current({ state, empire: 0, hull })!
		const weapons: string[] = design.sections.flatMap((section) => section.weapons)
		out[hull] = {
			line: design.line,
			weapons: [...new Set(weapons)],
			craft: [...new Set(design.sections.flatMap((section) => section.craft))],
			pointDefense: weapons.filter((id) => COMPONENTS.weapon({ id }).size === "point-defense").length,
			jump: design.ftl,
		}
	}
	return out
}

describe("starreach fleet composition", () => {
	afterEach(() => {
		REGISTRY.install({ domains: [] })
	})

	it("large hull rows match the DP39 table", () => {
		const titan = COMPONENTS.hull({ id: "titan" })
		const colossus = COMPONENTS.hull({ id: "colossus" })
		const juggernaut = COMPONENTS.hull({ id: "juggernaut" })
		expect([titan.hp, titan.buildDays, titan.upkeepEnergy, titan.upkeepAlloys, titan.navalSize]).toEqual([20000, 1800, 16, 8, 80])
		expect([colossus.hp, colossus.buildDays, colossus.upkeepEnergy, colossus.upkeepAlloys, colossus.cost.alloys]).toEqual([30000, 3600, 32, 16, 10000])
		expect([juggernaut.hp, juggernaut.buildDays, juggernaut.upkeepEnergy, juggernaut.upkeepAlloys]).toEqual([100000, 3600, 32, 16])
		STATS.hulls = { titan, colossus, juggernaut }
	})

	it("rejects a merge over the command limit until a modifier raises it", () => {
		const plain = quietGame({ seed: SEED, sources: [] })
		const state = plain
		const system = state.galaxy.homes[0]!
		const a = spawnShips({ state, empire: 0, system, kind: "corvette", count: 20 })
		const b = spawnShips({ state, empire: 0, system, kind: "corvette", count: 1 })
		expect(COMMAND_LIMIT.limit({ state, fleet: a })).toBe(COMMAND_LIMIT.COMMAND_LIMIT_BASE)
		expect(COMMAND_LIMIT.used({ state, empire: 0, ships: a.ships })).toBe(100)
		expect(COMMANDS.validate({ state, command: { kind: "merge-fleet", empire: 0, into: a.id, from: b.id } })).toEqual({ accepted: false, reason: "over-command-limit" })
		expect(COMMAND_LIMIT.overflow({ state, fleet: FLEETS.find({ state, id: a.id })! })).toEqual([])
		a.ships.push(...b.ships)
		expect(COMMAND_LIMIT.overflow({ state, fleet: a })).toEqual([b.ships[0]!.id])
		a.ships.pop()
		const raised = quietGame({ seed: SEED, sources: [({ scope }) => (scope.kind === "empire" ? { "command-limit": 20 } : {})] })
		const home = raised.galaxy.homes[0]!
		const c = spawnShips({ state: raised, empire: 0, system: home, kind: "corvette", count: 20 })
		const d = spawnShips({ state: raised, empire: 0, system: home, kind: "corvette", count: 1 })
		expect(COMMANDS.validate({ state: raised, command: { kind: "merge-fleet", empire: 0, into: c.id, from: d.id } })).toEqual({ accepted: true })
	})

	it("limits colossi and juggernauts to one and titans to one per four upgraded starbases", () => {
		const { state } = armed({ extra: [] })
		const yard = SHIPYARDS.yardOf({ state, empire: 0 })
		STARBASE_RECORDS.ensure({ state, system: state.galaxy.homes[0]!, empire: 0 }).buildings.push("capital-yards") // M32
		const build = { kind: "build-ship", empire: 0, yard, ship: "colossus" } as const
		expect(COMMANDS.apply({ state, command: build })).toEqual({ accepted: true })
		expect(COMMANDS.validate({ state, command: build })).toEqual({ accepted: false, reason: "hull-limit" })
		const titan = { kind: "build-ship", empire: 0, yard, ship: "titan" } as const
		expect(COMMANDS.validate({ state, command: titan })).toEqual({ accepted: false, reason: "hull-limit" })
		for (let i = 0; i < HULL_LIMITS.TITAN_CAP_PER_STARBASES; i++) STARBASE_RECORDS.ensure({ state, system: i + 1, empire: 0 }).level = 1
		expect(COMMANDS.apply({ state, command: titan })).toEqual({ accepted: true })
		expect(COMMANDS.validate({ state, command: titan })).toEqual({ accepted: false, reason: "hull-limit" })
	})

	it("point defense removes missile and craft damage before it lands", () => {
		const outpost = { empire: 1, system: 0, hp: 1, armor: 0, weapons: [] as WeaponGroup[] }
		const target = { kind: "outpost", outpost, evasion: 0 } as const
		const pool = { component: "strike-craft-1", capacity: 8, alive: 8, launchLeft: 0 }
		const weapon = { hullDamage: 1, shieldDamage: 1, shieldPenetration: 0, armorDamage: 1, armorPenetration: 0 }
		const hits: Hit[] = [
			{ target, weapon, damage: 100, shooter: null, guided: { health: 60, pool: null } },
			{ target, weapon, damage: 100, shooter: null, guided: { health: 40, pool } },
			{ target, weapon, damage: 100, shooter: null, guided: null },
		]
		CRAFT.intercept({ hits, capacity: new Map([[1, 50]]) })
		expect(hits.map((hit) => hit.damage)).toEqual([50, 50, 100])
		expect(pool.alive).toBeCloseTo(4, 9)
		CRAFT.intercept({ hits, capacity: new Map([[1, 1e9]]) })
		expect(hits.map((hit) => hit.damage)).toEqual([0, 0, 100])
	})

	it("a launched wing fires only after its launch time, and ships earn experience and ranks", () => {
		const { state, system } = armed({ extra: [] })
		COMBAT.setHostile({ state, a: 0, b: 1, hostile: true })
		const carrier = spawnShips({ state, empire: 0, system, kind: "corvette", count: 1 })
		const prey = spawnShips({ state, empire: 1, system, kind: "battleship", count: 1 })
		const row = COMPONENTS.craft({ id: "strike-craft-1" })
		const ship = carrier.ships[0]!
		ship.craft = [{ component: row.id, capacity: row.count, alive: row.count, launchLeft: row.launchTime }]
		const hull = prey.ships[0]!.layers.hull
		COMBAT.day({ state })
		COMBAT.day({ state })
		expect(prey.ships[0]!.layers.hull).toBe(hull)
		const before = prey.ships[0]!.layers.shield + prey.ships[0]!.layers.armor
		COMBAT.day({ state })
		expect(prey.ships[0]!.layers.shield + prey.ships[0]!.layers.armor).toBeLessThan(before)
		expect(ship.xp).toBeGreaterThanOrEqual(SHIP_RANKS.SHIP_XP_PER_BATTLE)

		const veteran = spawnShips({ state, empire: 0, system, kind: "corvette", count: 1 }).ships[0]!
		const hullBefore = veteran.max.hull
		for (const [xp, name] of [[100, "experienced"], [300, "veteran"], [900, "elite"]] as const) {
			SHIP_RANKS.award({ ship: veteran, xp: xp - veteran.xp })
			expect(SHIP_RANKS.rowOf({ ship: veteran }).name).toBe(name)
		}
		expect(veteran.max.hull).toBeCloseTo(hullBefore * 1.1, 6)
		expect(SHIP_RANKS.rowOf({ ship: veteran }).damage).toBe(0.4)
	})

	it("scores weapon lines against the enemy's shield and armor mix", () => {
		const { state } = armed({ extra: [] })
		const open = shape({ state, profile: COUNTER.NO_PROFILE })
		const shield = shape({ state, profile: SHIELD_HEAVY })
		const armor = shape({ state, profile: ARMOR_HEAVY })
		const guided = shape({ state, profile: GUIDED_HEAVY })
		const plasma = shape({ state, profile: PLASMA_CASE })
		const lines = (set: Record<string, unknown>) => Object.values(set).map((row) => (row as { line: string }).line)
		expect(new Set(lines(shield)).size).toBe(1)
		expect(new Set(lines(armor)).size).toBe(1)
		expect(lines(shield)[0]).not.toBe(lines(armor)[0])
		expect(lines(plasma)).toContain("plasma")
		expect(JSON.stringify(guided)).not.toBe(JSON.stringify(open))
		expect(Object.values(guided).some((row) => (row as { pointDefense: number }).pointDefense > 0)).toBe(true)
		expect(Object.values(open).every((row) => (row as { pointDefense: number }).pointDefense === 0)).toBe(true)
		STATS.counter = { open, shield, armor, plasma, guided, profiles: { SHIELD_HEAVY, ARMOR_HEAVY, GUIDED_HEAVY } }
	})

	it("routes around avoided systems when another path exists, and still enters an avoided destination", () => {
		const state = quietGame({ seed: SEED, sources: [] })
		const home = state.galaxy.systemOwner.indexOf(0)
		const fleet = spawnShips({ state, empire: 0, system: home, kind: "corvette", count: 1 })
		const mover = FLEETS.moverOf({ state, fleet })
		let target = -1
		let middle = -1
		for (let system = 0; system < state.galaxy.systemCount && target < 0; system++) {
			const direct = FLEETS.route({ state, from: home, to: system, mover })
			if (direct === null || direct.path.length !== 4) continue
			const via = direct.path[1]!
			FLEETS.setTransit({ closed: [], avoided: [({ system: candidate }) => candidate === via], stops: [] })
			const detour = FLEETS.plan({ state, fleet, stops: [system] })
			if (detour !== null && !detour.some((step) => step.system === via)) {
				target = system
				middle = via
			}
		}
		expect(target).toBeGreaterThanOrEqual(0)
		FLEETS.setTransit({ closed: [], avoided: [({ system: candidate }) => candidate === middle], stops: [] })
		const around = FLEETS.plan({ state, fleet, stops: [target] })!
		expect(around.some((step) => step.system === middle)).toBe(false)
		expect(around[around.length - 1]!.system).toBe(target)
		FLEETS.setTransit({ closed: [], avoided: [({ system: candidate }) => candidate === target], stops: [] })
		const into = FLEETS.plan({ state, fleet, stops: [target] })!
		expect(into[into.length - 1]!.system).toBe(target)
	})

	it("writes the composition stats", () => {
		mkdirSync("stats/starreach", { recursive: true })
		writeFileSync("stats/starreach/composition.json", JSON.stringify(STATS, null, 2))
	})
})
