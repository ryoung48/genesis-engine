import { afterEach, describe, expect, it } from "vitest"
import { COMBAT } from "@/model/starreach/combat"
import { COMMANDS } from "@/model/starreach/commands"
import { CLOAK } from "@/model/starreach/detection/cloak"
import { DETECTION } from "@/model/starreach/detection"
import { RESOURCE_STOCK } from "@/model/starreach/economy/resources"
import { SHIPS } from "@/model/starreach/fleets/ships"
import { SHIPYARDS } from "@/model/starreach/fleets/yards"
import { BODIES } from "@/model/starreach/generation/bodies"
import { MODIFIERS } from "@/model/starreach/modifiers"
import { STARBASE_CATALOG } from "@/model/starreach/starbases/catalog"
import { STARBASE_DEFENSE } from "@/model/starreach/starbases/defense"
import { STARBASE_EFFECTS } from "@/model/starreach/starbases/effects"
import { STARBASE_INCOME } from "@/model/starreach/starbases/income"
import { STARBASE_RECORDS } from "@/model/starreach/starbases/records"
import { STARBASES } from "@/model/starreach/starbases"
import type { Starbase } from "@/model/starreach/starbases/types"
import type { GameState } from "@/model/starreach/state/types"
import { TABLES } from "@/model/starreach/tables"
import { REGISTRY } from "@/model/starreach/tick/registry"
import { STATIONS } from "@/model/starreach/territory/stations"
import { quietGame, spawnShips } from "@/test/starreach/fleets-fixture"

const EMPIRE = 0
const ENEMY = 1
const RICH = 100000
const DARK_MATTER_YIELDS: readonly (readonly [string, number])[] = [
	["dark-matter-deposit-1", 1],
	["dark-matter-deposit-2", 2],
	["dark-matter-deposit-3", 3],
	["dark-matter-deposit-10", 10],
]

function game(): GameState {
	const state = quietGame({ seed: "starbase-modules-1", sources: [] })
	for (const stock of state.stockpiles) stock.resources.alloys = RICH
	return state
}

function grant(state: GameState, techs: string[]): void {
	state.techs[EMPIRE] = [...new Set([...state.techs[EMPIRE]!, ...techs])]
}

function base(state: GameState, empire = EMPIRE): Starbase {
	const system = state.galaxy.homes[empire]!
	const starbase = STARBASE_RECORDS.ensure({ state, system, empire })
	starbase.level = 4
	return starbase
}

function fit({ state, starbase, modules, buildings }: { state: GameState; starbase: Starbase; modules: string[]; buildings: string[] }): void {
	starbase.modules = modules
	starbase.buildings = buildings
	STARBASE_DEFENSE.refresh({ state, starbase })
}

function module(id: string) {
	return STARBASE_CATALOG.module({ id })!
}

function building(id: string) {
	return STARBASE_CATALOG.building({ id })!
}

describe("starreach starbase modules, buildings, detection and cloaking", () => {
	afterEach(() => {
		REGISTRY.install({ domains: [] })
	})

	it("the extracted rows carry the 4.6.2 costs, days, upkeep and tech", () => {
		expect(module("detection-array")).toMatchObject({ buildDays: 180, cost: { alloys: 100 }, upkeep: { energy: 1 }, prerequisites: ["detection-array"] })
		expect(module("hangar-bay")).toMatchObject({ buildDays: 180, cost: { alloys: 120 }, upkeep: { energy: 1 }, hangars: 1, prerequisites: ["strike-craft-1"] })
		expect(module("particle-launcher")).toMatchObject({ weaponLine: "energy-torpedo", weaponSize: "launcher", cost: { alloys: 120 }, prerequisites: ["energy-torpedoes-1"] })
		expect(building("dark-matter-detector")).toMatchObject({ buildDays: 360, cost: { alloys: 500, "dark-flux": 25 }, upkeep: { energy: 5, "dark-flux": 0.25 }, requiresModules: ["detection-array"] })
		expect(building("command-center")).toMatchObject({ buildDays: 360, cost: { alloys: 250 }, upkeep: { energy: 5 }, requiresLevel: "star-fortress" })
		expect(building("nebula-refinery")).toMatchObject({ buildDays: 360, produces: { minerals: 10 }, upkeep: { energy: 2 }, requiresSites: ["nebula"] })
		expect(building("fleet-academy")).toMatchObject({ startingExperience: 100, requiresModules: ["shipyard"] })
		expect(TABLES.starbases().cloakLevels.map((row) => [row.strength, row.speedMult])).toEqual([[0, 0], [1, -0.5], [2, -0.4], [3, -0.3], [4, -0.2], [5, -0.1], [6, 0], [7, 0], [8, 0], [9, 0], [10, 0]])
	})

	it("a nebula refinery needs a nebula system and pays minerals", () => {
		const state = game()
		const starbase = base(state)
		grant(state, ["space-mining-1"])
		const command = { kind: "build-starbase-building", empire: EMPIRE, system: starbase.system, building: "nebula-refinery" } as const
		state.worlds.systems.inNebula[starbase.system] = 0
		expect(COMMANDS.validate({ state, command })).toEqual({ accepted: false, reason: "wrong-site" })
		state.worlds.systems.inNebula[starbase.system] = 1
		expect(COMMANDS.validate({ state, command })).toEqual({ accepted: true })
		const before = STARBASE_INCOME.flows({ state, empire: EMPIRE, naval: 1 }).minerals
		starbase.buildings = ["nebula-refinery"]
		expect(STARBASE_INCOME.flows({ state, empire: EMPIRE, naval: 1 }).minerals - before).toBeCloseTo(10, 6)
	})

	it("a black hole observatory pays research by star class: 10 physics and 5 engineering at a black hole, 1 physics at a normal star", () => {
		const state = game()
		const starbase = base(state)
		fit({ state, starbase, modules: [], buildings: ["black-hole-observatory"] })
		const flows = () => STARBASE_INCOME.flows({ state, empire: EMPIRE, naval: 1 })
		state.worlds.systems.starClass[starbase.system] = "black-hole"
		expect(flows().physics).toBeCloseTo(10, 6)
		expect(flows().engineering).toBeCloseTo(5, 6)
		state.worlds.systems.starClass[starbase.system] = "g"
		expect(flows().physics).toBeCloseTo(1, 6)
		expect(flows().engineering).toBeCloseTo(0, 6)
	})

	it("a resource silo raises the stockpile cap by 5000, or 10000 with construction templates", () => {
		const state = game()
		const starbase = base(state)
		fit({ state, starbase, modules: [], buildings: ["resource-silo"] })
		expect(MODIFIERS.of({ state, scope: { kind: "empire", empire: EMPIRE } })["stockpile-cap"]).toBe(5000)
		grant(state, ["construction-templates"])
		expect(MODIFIERS.of({ state, scope: { kind: "empire", empire: EMPIRE } })["stockpile-cap"]).toBe(10000)
	})

	it("detection arrays add one each and a dark matter detector adds one per three arrays", () => {
		const state = game()
		const starbase = base(state)
		fit({ state, starbase, modules: ["detection-array", "detection-array", "detection-array", "detection-array"], buildings: [] })
		expect(starbase.derived.detection).toBe(4)
		fit({ state, starbase, modules: ["detection-array", "detection-array", "detection-array", "detection-array"], buildings: ["dark-matter-detector"] })
		expect(starbase.derived.detection).toBe(4 + Math.floor(4 / 3))
		expect(DETECTION.strength({ state, empire: EMPIRE, system: starbase.system })).toBe(5)
		fit({ state, starbase, modules: ["anchorage", "anchorage"], buildings: ["dark-matter-detector"] })
		expect(starbase.derived.detection).toBe(0)
	})

	it("a fleet cloaked above an empire's detection is hidden, and seen once detection reaches its strength", () => {
		const state = game()
		const starbase = base(state)
		const fleet = spawnShips({ state, empire: ENEMY, system: starbase.system, kind: "corvette", count: 2 })
		const design = state.designs[ENEMY]!.designs[fleet.ships[0]!.design]!
		expect(DETECTION.visible({ state, viewer: EMPIRE, fleet })).toBe(true)
		design.stats.cloak = 2
		expect(CLOAK.fleetStrength({ state, fleet })).toBe(2)
		expect(CLOAK.speedMult({ strength: 2 })).toBe(-0.4)
		expect(DETECTION.visible({ state, viewer: ENEMY, fleet })).toBe(true)
		expect(DETECTION.visible({ state, viewer: EMPIRE, fleet })).toBe(false)
		fit({ state, starbase, modules: ["detection-array"], buildings: [] })
		expect(DETECTION.visible({ state, viewer: EMPIRE, fleet })).toBe(false)
		fit({ state, starbase, modules: ["detection-array", "detection-array"], buildings: [] })
		expect(DETECTION.visible({ state, viewer: EMPIRE, fleet })).toBe(true)
		const slowed = SHIPS.speed({ state, empire: ENEMY, ship: fleet.ships[0]!, fleet: fleet.id })
		design.stats.cloak = 0
		expect(slowed / SHIPS.speed({ state, empire: ENEMY, ship: fleet.ships[0]!, fleet: fleet.id })).toBeCloseTo(0.6, 6)
	})

	it("a communications jammer slows hostile fleets and a disruption field cuts their shields; neither touches the owner", () => {
		const state = game()
		const starbase = base(state)
		const hostile = spawnShips({ state, empire: ENEMY, system: starbase.system, kind: "corvette", count: 1 })
		const own = spawnShips({ state, empire: EMPIRE, system: starbase.system, kind: "corvette", count: 1 })
		COMBAT.setHostile({ state, a: EMPIRE, b: ENEMY, hostile: true })
		fit({ state, starbase, modules: [], buildings: ["communications-jammer", "disruption-field"] })
		const hostileMods = MODIFIERS.of({ state, scope: { kind: "fleet", fleet: hostile.id } })
		expect(hostileMods["ship-disengage-chance"]).toBeCloseTo(-0.2, 6)
		expect(hostileMods["ship-speed"]).toBeCloseTo(-0.2, 6)
		expect(hostileMods["ship-shield"]).toBeCloseTo(-0.2, 6)
		expect(MODIFIERS.of({ state, scope: { kind: "fleet", fleet: own.id } })["ship-speed"] ?? 0).toBe(0)
		const ship = hostile.ships[0]!
		ship.max.shield = 1000
		ship.layers.shield = 1000
		STARBASES.day({ state })
		expect(ship.layers.shield).toBeCloseTo(800, 6)
		expect(own.ships[0]!.layers.shield).toBe(own.ships[0]!.max.shield)
	})

	it("a command center buffs friendly fire rate and a warp fluctuator friendly disengagement", () => {
		const state = game()
		const starbase = base(state)
		const own = spawnShips({ state, empire: EMPIRE, system: starbase.system, kind: "corvette", count: 1 })
		fit({ state, starbase, modules: [], buildings: ["command-center", "warp-fluctuator"] })
		const mods = MODIFIERS.of({ state, scope: { kind: "fleet", fleet: own.id } })
		expect(mods["ship-fire-rate"]).toBeCloseTo(0.1, 6)
		expect(mods["ship-disengage-chance"]).toBeCloseTo(0.2, 6)
		const low = game()
		const lowBase = STARBASE_RECORDS.ensure({ state: low, system: low.galaxy.homes[EMPIRE]!, empire: EMPIRE })
		lowBase.level = 1
		grant(low, ["command-matrix"])
		expect(COMMANDS.validate({ state: low, command: { kind: "build-starbase-building", empire: EMPIRE, system: lowBase.system, building: "command-center" } })).toEqual({ accepted: false, reason: "level-too-low" })
	})

	it("a target uplink computer lengthens starbase weapon range and a hangar bay arms the outpost with strike craft", () => {
		const state = game()
		const starbase = base(state)
		grant(state, ["strike-craft-1"])
		fit({ state, starbase, modules: ["hangar-bay"], buildings: ["target-uplink-computer"] })
		expect(starbase.derived.weaponRange).toBeCloseTo(0.5, 6)
		expect(starbase.derived.hangars).toEqual(["strike-craft-1"])
	})

	it("an astromining bay and hub raise the system's mining station output", () => {
		const state = game()
		const starbase = base(state)
		fit({ state, starbase, modules: ["astromining-bay"], buildings: [] })
		expect(STARBASE_EFFECTS.systemStationMult({ state, system: starbase.system, kind: "mining" })).toBeCloseTo(0.15, 6)
		fit({ state, starbase, modules: ["astromining-bay"], buildings: ["astromining-hub"] })
		expect(STARBASE_EFFECTS.systemStationMult({ state, system: starbase.system, kind: "mining" })).toBeCloseTo(0.25, 6)
	})

	it("a fleet academy launches ships with 100 experience", () => {
		const state = game()
		const starbase = base(state)
		fit({ state, starbase, modules: ["shipyard"], buildings: ["fleet-academy"] })
		const yard = state.fleets.yards.findIndex((entry) => entry.empire === EMPIRE && entry.system === starbase.system)
		const fleets = state.fleets.fleets.length
		expect(COMMANDS.apply({ state, command: { kind: "build-ship", empire: EMPIRE, yard, ship: "corvette" } })).toEqual({ accepted: true })
		for (let day = 0; day < 120 && state.fleets.fleets.length === fleets; day++) SHIPYARDS.day({ state })
		const launched = state.fleets.fleets[state.fleets.fleets.length - 1]!
		expect(state.fleets.fleets.length).toBe(fleets + 1)
		expect(launched.ships[0]!.xp).toBe(100)
	})

	it("dark matter deposits pay 1, 2, 3 and 10 dark flux through a station", () => {
		const state = game()
		const system = state.galaxy.homes[EMPIRE]!
		const body = BODIES.ofSystem({ state, system }).find((candidate) => !BODIES.isStar({ state, body: candidate }))!
		grant(state, ["mine-dark-matter"])
		for (const [deposit, yieldAmount] of DARK_MATTER_YIELDS) {
			state.worlds.deposits.deposits[body] = [deposit]
			state.territory.stations = [{ empire: EMPIRE, body }]
			STATIONS.refresh({ state, empire: EMPIRE })
			expect(state.stockpiles[EMPIRE]!.stationIncome["dark-flux"]).toBeCloseTo(yieldAmount, 6)
		}
		expect(RESOURCE_STOCK.RESOURCES).toContain("dark-flux")
	})
})
