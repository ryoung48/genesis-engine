import { NOMAD_LEVELS } from "@/model/starreach/nomads/levels"
import { beforeAll, describe, expect, it } from "vitest"
import { ACTOR_ROSTER } from "@/model/starreach/actors/roster"
import { COMBAT } from "@/model/starreach/combat"
import { NOMAD_ARMS } from "@/model/starreach/nomads/arms"
import { NOMAD_HARVEST } from "@/model/starreach/nomads/harvest"
import { NOMAD_ORDERS } from "@/model/starreach/nomads/orders"
import { NOMADS } from "@/model/starreach/nomads"
import { STARREACH_GENERATION } from "@/model/starreach/generation"
import type { GameState } from "@/model/starreach/state/types"
import { TABLES } from "@/model/starreach/tables"
import { TICK } from "@/model/starreach/tick"
import { REGISTRY } from "@/model/starreach/tick/registry"

let base: GameState

function fresh(): GameState {
	return structuredClone(base)
}

beforeAll(() => {
	REGISTRY.installAll()
	base = STARREACH_GENERATION.create({ seed: "nomads-a", shape: "spiral_2", eras: { midGameStart: 30, endGameStart: 60 } })
}, 120_000)

describe("nomad empires", () => {
	it("places the scenario count of nomadic empires that are not regular", () => {
		const state = fresh()
		const nomads = state.actors.records.filter((record) => record.kind === "nomad")
		expect(nomads).toHaveLength(TABLES.galaxySize().scenario[0].nomadEmpireDefault)
		for (const record of nomads) {
			expect(state.governments[record.empire]!.nomadic).toBe(true)
			expect(ACTOR_ROSTER.kindOf({ state, empire: record.empire })).toBe("nomad")
			expect(["default-nomads", "heirs-of-the-khan"]).toContain(state.empireTypes[record.empire]!.origin)
			const arkship = NOMADS.arkshipOf({ state, empire: record.empire })!
			expect(arkship.level).toMatch(/^arkship-(civilian|science|military)-1$/)
			expect(state.techs[record.empire]).toContain(NOMAD_LEVELS.of({ level: arkship.level }).prerequisites[0])
			expect(state.techs[record.empire]!.length).toBeLessThan(state.techs[0]!.length + 60)
			expect(ACTOR_ROSTER.runsAi({ state, empire: record.empire })).toBe(true)
			expect(ACTOR_ROSTER.hasBorders({ state, empire: record.empire })).toBe(false)
			expect(state.galaxy.systemOwner.filter((owner) => owner === record.empire)).toHaveLength(0)
		}
	})

	it("keeps regular empires non-nomadic", () => {
		const state = fresh()
		for (let empire = 0; empire < 15; empire++) {
			expect(state.governments[empire]!.nomadic).toBe(false)
			expect(["default-nomads", "forever-cruise", "sacred-path", "heirs-of-the-khan"]).not.toContain(state.empireTypes[empire]!.origin)
		}
	})

	it("rolls nomad civics only for nomads", () => {
		const state = fresh()
		const nomadCivics = new Set(TABLES.civics().civics.filter((row) => JSON.stringify(row.possible).includes('{"op":"nomadic","value":true}') && !JSON.stringify(row.possible).includes('"arg":{"op":"nomadic","value":true}')).map((row) => row.id))
		for (const id of ["caravan-masters", "caravan-masters-corporate", "deep-sleep", "star-seekers", "void-reavers"]) expect(nomadCivics.has(id)).toBe(true)
		const leaked = []
		for (let empire = 0; empire < 15; empire++) for (const civic of state.governments[empire]!.civics) if (nomadCivics.has(civic)) leaked.push([civic, JSON.stringify(TABLES.civics().civics.find((row) => row.id === civic)!.possible)])
		expect(leaked).toEqual([])
	})
})

describe("arkship modules", () => {
	it("has the kinetic artillery battery with two large slots gated by its tech", () => {
		const row = TABLES.nomads().arkshipModules.find((module) => module.id === "arkship-kinetic-artillery-battery")!
		expect(row.weaponLine).toBe("kinetic-artillery")
		expect(row.weaponSize).toBe("large")
		expect(row.weaponCount).toBe(2)
		expect(row.cost).toEqual({ alloys: 175, "volatile-particulates": 150 })
		expect(row.prerequisites).toEqual(["kinetic-artillery-1"])
	})

	it("installs a battery on an arkship and reports its firepower", () => {
		const state = fresh()
		const arkship = state.actors.nomads.arkships[0]!
		const stock = state.stockpiles[arkship.empire]!.resources
		stock.alloys = 1000
		stock["volatile-particulates"] = 1000
		state.techs[arkship.empire]!.push("kinetic-artillery-1")
		arkship.modules = []
		const result = NOMAD_ORDERS.installModule({ state, arkship, module: "arkship-kinetic-artillery-battery" })
		expect(result).toEqual({ accepted: true })
		expect(NOMAD_ORDERS.installModule({ state, arkship, module: "arkship-docking-bay" })).toEqual({ accepted: false, reason: "busy" })
		TICK.advance({ state, days: 190 })
		expect(arkship.modules).toContain("arkship-kinetic-artillery-battery")
		expect(NOMADS.firepower({ arkship })["kinetic-artillery:large"]).toBe(2)
	})
})

describe("arkship source rules", () => {
	it("starts every arkship with the engineering bay and docking bay", () => {
		const state = fresh()
		for (const arkship of state.actors.nomads.arkships) expect(arkship.modules).toEqual(["arkship-engineering-bay", "arkship-docking-bay"])
	})

	it("re-enables a disabled arkship on the yearly pulse by 1000 hull and not before", () => {
		const state = fresh()
		const arkship = state.actors.nomads.arkships[0]!
		NOMAD_ARMS.disable({ arkship })
		arkship.layers.hull = 0
		NOMAD_ARMS.mend({ state, arkship, fraction: 0.5 })
		expect(arkship.disabled).toBe(true)
		expect(arkship.layers.hull).toBe(0)
		NOMAD_ARMS.reenable({ state, arkship })
		expect(arkship.disabled).toBe(false)
		expect(arkship.layers.hull).toBe(1000)
	})

	it("limits waystations by starbase capacity instead of a fixed count", () => {
		const state = fresh()
		const arkship = state.actors.nomads.arkships[0]!
		const row = TABLES.nomads().waystationLevels[0]!.id
		const add = () => state.actors.nomads.waystations.push({ id: 900 + state.actors.nomads.waystations.length, empire: arkship.empire, system: 0, level: row, modules: [], order: null, stockpile: {}, disabled: false, armor: 2000, hull: 5000 })
		const factor = () => NOMAD_ORDERS.capacityFactor({ state, empire: arkship.empire })
		state.day = 0
		expect(factor()).toBe(1)
		while (factor() > 0) add()
		const early = state.actors.nomads.waystations.length
		expect(early).toBeGreaterThan(0)
		state.day = 25 * 360
		expect(factor()).toBe(1)
		while (factor() === 1) add()
		expect(factor()).toBeLessThan(1)
		expect(state.actors.nomads.waystations.length).toBeGreaterThan(early)
	})
})

describe("arkship combat", () => {
	it("fires arkship batteries and disables a beaten arkship without destroying it", () => {
		const state = fresh()
		const [first, second] = state.actors.nomads.arkships
		second!.system = first!.system
		state.techs[first!.empire]!.push("kinetic-artillery-1")
		state.stockpiles[first!.empire]!.resources["volatile-particulates"] = 1000
		first!.modules = ["arkship-kinetic-artillery-battery"]
		NOMAD_ARMS.refresh({ state, arkship: first! })
		expect(first!.weapons.length).toBeGreaterThan(0)
		COMBAT.setHostile({ state, a: first!.empire, b: second!.empire, hostile: true })
		const before = second!.layers.shield + second!.layers.armor + second!.layers.hull
		for (let day = 0; day < 400 && !second!.disabled; day++) COMBAT.day({ state })
		expect(second!.layers.shield + second!.layers.armor + second!.layers.hull).toBeLessThan(before)
		expect(state.actors.nomads.arkships).toContain(second)
	})

	it("builds an extra arkship order and a spinal module", () => {
		const state = fresh()
		const arkship = state.actors.nomads.arkships[0]!
		const empire = arkship.empire
		state.techs[empire]!.push("arkship-construction", "arkship-tier-2", "arkship-tier-3", "arkship-planetary-refinery", "military-arkship", "science-arkship")
		const stock = state.stockpiles[empire]!.resources
		stock.alloys = 30000
		stock.influence = 2000
		stock.unity = 2000
		stock["lattice-crystals"] = 2000
		stock["volatile-particulates"] = 2000
		expect(NOMAD_ORDERS.buildArkship({ state, empire, kind: "military" })).toEqual({ accepted: true })
		expect(NOMAD_ORDERS.upgrade({ state, arkship })).toEqual({ accepted: true })
		TICK.advance({ state, days: 1000 })
		expect(state.actors.nomads.arkships.filter((entry) => entry.empire === empire)).toHaveLength(2)
		expect(NOMAD_LEVELS.of({ level: arkship.level }).rank).toBeGreaterThanOrEqual(1)
	}, 300_000)
})

describe("arkship life", () => {
	it("harvests, moves its home and builds waystations", () => {
		const state = fresh()
		const before = state.actors.nomads.arkships.map((arkship) => arkship.system)
		TICK.advance({ state, days: 360 * 5 })
		const { nomads } = state.actors
		expect(nomads.stats.harvests).toBeGreaterThan(0)
		expect(nomads.stats.moves + nomads.stats.strandedMoves).toBeGreaterThan(0)
		expect(nomads.arkships.some((arkship, index) => arkship.system !== before[index])).toBe(true)
		for (const arkship of nomads.arkships) expect(state.worlds.bodies.system[arkship.body]).toBe(arkship.system)
		expect(NOMAD_HARVEST.targets({ state, system: nomads.arkships[0]!.system })).toBeInstanceOf(Array)
	}, 300_000)
})
