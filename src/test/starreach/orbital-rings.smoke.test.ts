import { afterEach, describe, expect, it } from "vitest"
import { AI_RINGS } from "@/model/starreach/ai/starbases/rings"
import { COLONY } from "@/model/starreach/colonies"
import { COMMANDS } from "@/model/starreach/commands"
import { KNOWLEDGE } from "@/model/starreach/knowledge"
import { MEGASTRUCTURES } from "@/model/starreach/megastructures"
import { MEGASTRUCTURE_SITES } from "@/model/starreach/megastructures/sites"
import { MODIFIERS } from "@/model/starreach/modifiers"
import { STARBASES } from "@/model/starreach/starbases"
import { STARBASE_CATALOG } from "@/model/starreach/starbases/catalog"
import { STARBASE_DEFENSE } from "@/model/starreach/starbases/defense"
import { STARBASE_INCOME } from "@/model/starreach/starbases/income"
import { NAVAL } from "@/model/starreach/starbases/naval"
import { STARBASE_RECORDS } from "@/model/starreach/starbases/records"
import { RING_JOBS } from "@/model/starreach/starbases/rings/jobs"
import { RING_RECORDS } from "@/model/starreach/starbases/rings/records"
import type { Ring, RingCommand } from "@/model/starreach/starbases/rings/types"
import { STATE } from "@/model/starreach/state"
import type { GameState } from "@/model/starreach/state/types"
import { TABLES } from "@/model/starreach/tables"
import { PROJECTS } from "@/model/starreach/territory/projects"
import { TICK } from "@/model/starreach/tick"
import { REGISTRY } from "@/model/starreach/tick/registry"
import { defaultEmpire } from "@/test/starreach/economy-fixture"
import { quietGame, spawnShips } from "@/test/starreach/fleets-fixture"

const SEED = "orbital-rings-1"
const RICH = 1_000_000
const RINGS = TABLES.rings()
const ALL_TECHS = TABLES.technology().techs.map((tech) => tech.id)
const FAMILY = "orbital-ring"
const FLIGHT_DAYS = 60

type Setup = {
	state: GameState
	empire: number
	body: number
	colony: number
}

function setup(): Setup {
	const state = quietGame({ seed: SEED, sources: [] })
	const empire = defaultEmpire({ state, kind: "regular" })
	for (const resource of Object.keys(state.stockpiles[empire]!.resources)) state.stockpiles[empire]!.resources[resource as keyof GameState["stockpiles"][number]["resources"]] = RICH
	state.techs[empire] = [...new Set([...state.techs[empire]!, ...ALL_TECHS])]
	const colony = state.colonies.find((row) => row.empire === empire)!
	return { state, empire, body: colony.body, colony: colony.id }
}

function ring({ state, empire, body }: Setup): Ring {
	const found = RING_RECORDS.found({ state, empire, body })
	STARBASE_RECORDS.ensure({ state, system: found.system, empire })
	return found
}

function module(setupped: Setup, id: string): RingCommand {
	return { kind: "build-ring-module", empire: setupped.empire, body: setupped.body, module: id }
}

function building(setupped: Setup, id: string): RingCommand {
	return { kind: "build-ring-building", empire: setupped.empire, body: setupped.body, building: id }
}

function upgrade(setupped: Setup): RingCommand {
	return { kind: "upgrade-ring", empire: setupped.empire, body: setupped.body }
}

function buildDays({ state, body }: { state: GameState; body: number }): number {
	let days = 0
	while (RING_RECORDS.ofBody({ state, body }) === undefined && days < 1000) {
		TICK.day({ state })
		days += 1
	}
	return days
}

function finish({ state }: { state: GameState }): void {
	for (let day = 0; day < 1100; day++) STARBASES.day({ state })
}

function run(setupped: Setup, command: RingCommand): void {
	expect(COMMANDS.validate({ state: setupped.state, command })).toEqual({ accepted: true })
	COMMANDS.apply({ state: setupped.state, command })
	finish({ state: setupped.state })
}

describe("starreach orbital rings", () => {
	afterEach(() => {
		REGISTRY.install({ domains: [] })
	})

	it("extracts the three tiers with the file's slots, costs, days and upkeep", () => {
		expect(RINGS.ringLevels.map((row) => [row.id, row.moduleSlots, row.buildingSlots, row.buildDays, row.upkeepEnergy])).toEqual([
			["ring-tier-1", 2, 0, 720, 2],
			["ring-tier-2", 3, 1, 900, 3],
			["ring-tier-3", 4, 2, 1080, 4],
		])
		expect(RINGS.ringLevels.map((row) => row.cost)).toEqual([
			{ influence: 50, alloys: 1000 },
			{ influence: 100, alloys: 2500 },
			{ influence: 150, alloys: 5000 },
		])
		expect(RINGS.ringLevels.map((row) => row.prerequisites)).toEqual([["orbital-ring-tier-1"], ["starbase-4"], ["starbase-5"]])
		expect(RINGS.ringLevels.map((row) => [row.minCapitalTier, row.minCapitalTierHive])).toEqual([[0, 0], [2, 2], [3, 2]])
		expect(RINGS.constants[0]).toMatchObject({ aiMinPopAmount: 2500, aiBigPopAmount: 5000, aiFreeDistrictLimit: 2 })
		expect(RINGS.ringModules.map((row) => row.id)).toEqual([
			"ring-habitation",
			"ring-shipyard",
			"ring-anchorage",
			"ring-laser-battery",
			"ring-mass-driver-battery",
			"ring-missile-battery",
			"ring-particle-launcher",
			"ring-hangar-bay",
		])
		expect(RINGS.ringBuildings.map((row) => row.id)).toContain("ring-embassy-complex")
		expect(RINGS.ringBuildings.map((row) => row.id)).not.toContain("ring-synapse-hub")
	})

	it("is built by a megastructure project, outside the megastructure limit, and becomes the colony's ring", () => {
		const { state, empire, body, colony } = setup()
		const system = state.worlds.bodies.system[body]!
		KNOWLEDGE.markSurveyed({ state, empire, system })
		const ship = spawnShips({ state, empire, system, kind: "construction", count: 1 }).id
		const command = { kind: "build-megastructure", empire, ship, family: FAMILY, system, body } as const
		expect(MEGASTRUCTURE_SITES.candidates({ state, empire, family: FAMILY }).some((site) => site.body === body)).toBe(true)
		const before = { ...state.stockpiles[empire]!.resources }
		expect(COMMANDS.validate({ state, command })).toEqual({ accepted: true })
		COMMANDS.apply({ state, command })
		const stock = state.stockpiles[empire]!.resources
		expect(before.alloys - stock.alloys).toBe(1000)
		expect(before.influence - stock.influence).toBe(50)
		expect(MEGASTRUCTURES.inProgress({ state, empire })).toBe(0)
		const site = state.megastructures.sites.find((row) => row.family === FAMILY)!
		expect(site.remaining).toBe(720)
		expect(MEGASTRUCTURE_SITES.check({ state, empire, family: FAMILY, system, body }).ok).toBe(false)
		const outpost = STARBASE_RECORDS.outpostAt({ state, system })!
		const hp = outpost.hp
		const days = buildDays({ state, body })
		expect(days).toBeGreaterThanOrEqual(720)
		expect(days).toBeLessThan(720 + FLIGHT_DAYS)
		const made = RING_RECORDS.ofBody({ state, body })!
		expect(made).toMatchObject({ empire, system, level: 0, body })
		expect(state.megastructures.sites.some((row) => row.family === FAMILY)).toBe(false)
		expect(outpost.hp).toBeGreaterThanOrEqual(hp + RINGS.ringLevels[0]!.hp)
		expect(MEGASTRUCTURE_SITES.check({ state, empire, family: FAMILY, system, body }).ok).toBe(false)
		expect(state.colonies[colony]!.body).toBe(body)
	})

	it("only a colony of the empire can hold a ring, and artificial or already ringed planets cannot", () => {
		const setupped = setup()
		const { state, empire, body } = setupped
		const system = state.worlds.bodies.system[body]!
		KNOWLEDGE.markSurveyed({ state, empire, system })
		const other = (empire + 1) % state.stockpiles.length
		expect(MEGASTRUCTURE_SITES.check({ state, empire: other, family: FAMILY, system, body }).ok).toBe(false)
		expect(MEGASTRUCTURE_SITES.check({ state, empire, family: FAMILY, system, body }).ok).toBe(true)
		ring(setupped)
		expect(MEGASTRUCTURE_SITES.check({ state, empire, family: FAMILY, system, body }).ok).toBe(false)
	})

	it("habitation adds a district slot, anchorage adds naval capacity, and the module slots cap at two on tier one", () => {
		const setupped = setup()
		const { state, empire, colony } = setupped
		ring(setupped)
		const slots = COLONY.freeSlots({ state, colony })
		const cap = NAVAL.cap({ state, empire })
		run(setupped, module(setupped, "ring-habitation"))
		expect(COLONY.freeSlots({ state, colony })).toBe(slots + 1)
		run(setupped, module(setupped, "ring-anchorage"))
		expect(NAVAL.cap({ state, empire })).toBeCloseTo(cap + 5, 6)
		expect(COMMANDS.validate({ state, command: module(setupped, "ring-shipyard") })).toEqual({ accepted: false, reason: "no-slot" })
	})

	it("a second habitation module needs a free district on the planet", () => {
		const setupped = setup()
		const { state, colony } = setupped
		ring(setupped)
		run(setupped, module(setupped, "ring-habitation"))
		const entry = state.colonies[colony]!
		const free = COLONY.freeSlots({ state, colony })
		entry.districts.city += free
		expect(COLONY.freeSlots({ state, colony })).toBe(0)
		expect(COMMANDS.validate({ state, command: module(setupped, "ring-habitation") })).toEqual({ accepted: false, reason: "no-slot" })
	})

	it("an upgrade needs the colony's capital tier and the tier's tech, then opens building slots", () => {
		const setupped = setup()
		const { state, empire, colony } = setupped
		const found = ring(setupped)
		state.colonies[colony]!.capitalTier = 1
		expect(COMMANDS.validate({ state, command: upgrade(setupped) })).toEqual({ accepted: false, reason: "capital-too-low" })
		state.colonies[colony]!.capitalTier = 2
		expect(COMMANDS.validate({ state, command: building(setupped, "ring-minerals-hub") })).toEqual({ accepted: false, reason: "no-slot" })
		const before = { ...state.stockpiles[empire]!.resources }
		run(setupped, upgrade(setupped))
		expect(found.level).toBe(1)
		expect(before.alloys - state.stockpiles[empire]!.resources.alloys).toBeCloseTo(2500 * (1 + (MODIFIERS.of({ state, scope: { kind: "empire", empire } })["starbase-upgrade-cost"] ?? 0)), 6)
		expect(before.influence - state.stockpiles[empire]!.resources.influence).toBeCloseTo(100 * (1 + (MODIFIERS.of({ state, scope: { kind: "empire", empire } })["starbase-upgrade-cost"] ?? 0)), 6)
		expect(COMMANDS.validate({ state, command: upgrade(setupped) })).toEqual({ accepted: false, reason: "capital-too-low" })
		state.colonies[colony]!.capitalTier = 3
		run(setupped, upgrade(setupped))
		expect(found.level).toBe(2)
		expect(COMMANDS.validate({ state, command: upgrade(setupped) })).toEqual({ accepted: false, reason: "max-level" })
	})

	it("a hub raises the planet's job output and pays its upkeep; the embassy complex needs the capital and adds envoys and jobs", () => {
		const setupped = setup()
		const { state, empire, colony } = setupped
		const found = ring(setupped)
		state.colonies[colony]!.capitalTier = 2
		run(setupped, upgrade(setupped))
		const base = MODIFIERS.of({ state, scope: { kind: "colony", colony } })["job-output:miner"] ?? 0
		const flows = STARBASE_INCOME.flows({ state, empire, naval: 1 })
		run(setupped, building(setupped, "ring-minerals-hub"))
		expect(found.buildings).toEqual(["ring-minerals-hub"])
		expect((MODIFIERS.of({ state, scope: { kind: "colony", colony } })["job-output:miner"] ?? 0) - base).toBeCloseTo(0.125, 6)
		const after = STARBASE_INCOME.flows({ state, empire, naval: 1 })
		expect(flows.energy - after.energy).toBeCloseTo(2, 6)
		expect(flows["volatile-particulates"] - after["volatile-particulates"]).toBeCloseTo(1, 6)
		state.colonies[colony]!.capitalTier = 3
		run(setupped, upgrade(setupped))
		const envoys = MODIFIERS.of({ state, scope: { kind: "empire", empire } }).envoys ?? 0
		expect(COMMANDS.validate({ state, command: building(setupped, "ring-embassy-complex") }).accepted).toBe(true)
		run(setupped, building(setupped, "ring-embassy-complex"))
		expect((MODIFIERS.of({ state, scope: { kind: "empire", empire } }).envoys ?? 0) - envoys).toBe(2)
		expect(Object.keys(RING_JOBS.of({ state, colony }))).toContain("politician")
		expect(COLONY.capacity({ state, colony }).politician).toBeGreaterThanOrEqual(100)
	})

	it("buildings the planet already has, or an embassy off the capital, are refused", () => {
		const setupped = setup()
		const { state, empire, colony } = setupped
		ring(setupped)
		state.colonies[colony]!.capitalTier = 3
		run(setupped, upgrade(setupped))
		run(setupped, upgrade(setupped))
		const other = state.colonies.find((row) => row.empire === empire && row.id !== colony)
		if (other !== undefined) {
			const second = RING_RECORDS.found({ state, empire, body: other.body })
			second.level = 1
			expect(COMMANDS.validate({ state, command: { kind: "build-ring-building", empire, body: other.body, building: "ring-embassy-complex" } })).toEqual({ accepted: false, reason: "needs-capital" })
		}
		state.colonies[colony]!.buildings.push({ id: "planetary-shield-generator" } as never)
		expect(COMMANDS.validate({ state, command: building(setupped, "ring-orbital-shield-generator") })).toEqual({ accepted: false, reason: "planet-blocked" })
	})

	it("ring batteries fire with the system outpost and add their hull and armor", () => {
		const setupped = setup()
		const { state, body } = setupped
		const found = ring(setupped)
		const outpost = STARBASE_RECORDS.outpostAt({ state, system: found.system })!
		const before = STARBASE_DEFENSE.maxOf({ state, outpost })
		const weapons = outpost.weapons.length
		run(setupped, module(setupped, "ring-laser-battery"))
		expect(found.modules).toEqual(["ring-laser-battery"])
		expect(outpost.weapons.length).toBe(weapons + 1)
		expect(outpost.weapons.at(-1)!.count).toBe(2)
		const after = STARBASE_DEFENSE.maxOf({ state, outpost })
		expect(after.hull - before.hull).toBeCloseTo(RINGS.ringLevels[0]!.hp * 0.2, 6)
		expect(after.armor - before.armor).toBeCloseTo(RINGS.ringLevels[0]!.armor * 0.2, 6)
		expect(RING_RECORDS.ofBody({ state, body })).toBe(found)
	})

	it("a ring hangar bay gives the system base a strike craft squadron", () => {
		const setupped = setup()
		const { state } = setupped
		const found = ring(setupped)
		const base = STARBASE_RECORDS.baseAt({ state, system: found.system })!
		expect(base.derived.hangars).toEqual([])
		run(setupped, module(setupped, "ring-hangar-bay"))
		expect(base.derived.hangars.length).toBe(1)
	})

	it("a ring shipyard gives the system a shipyard", () => {
		const setupped = setup()
		const { state, empire } = setupped
		const found = ring(setupped)
		state.fleets.yards = state.fleets.yards.filter((yard) => !(yard.empire === empire && yard.system === found.system))
		run(setupped, module(setupped, "ring-shipyard"))
		expect(state.fleets.yards.some((yard) => yard.empire === empire && yard.system === found.system)).toBe(true)
	})

	it("the ring follows its colony's owner and disappears with it", () => {
		const setupped = setup()
		const { state, empire, colony } = setupped
		const found = ring(setupped)
		const other = (empire + 1) % state.stockpiles.length
		state.colonies[colony]!.empire = other
		STARBASES.month({ state })
		expect(found.empire).toBe(other)
		state.colonies.splice(colony, 1)
		RING_RECORDS.reconcile({ state })
		expect(state.starbases.rings).toHaveLength(0)
	})

	it("rings survive a save and load", () => {
		const setupped = setup()
		const { state, body } = setupped
		ring(setupped)
		run(setupped, module(setupped, "ring-habitation"))
		const loaded = STATE.deserialize(STATE.serialize(state))
		expect(RING_RECORDS.ofBody({ state: loaded, body })).toMatchObject({ level: 0, modules: ["ring-habitation"], body })
	})

	it("the AI founds a ring on a colony of at least the file's pop floor, then equips it with habitation", () => {
		const setupped = setup()
		const { state, empire, colony, body } = setupped
		const system = state.worlds.bodies.system[body]!
		KNOWLEDGE.markSurveyed({ state, empire, system })
		const entry = state.colonies[colony]!
		entry.groups.splice(1)
		entry.groups[0]!.count = RINGS.constants[0].aiMinPopAmount - 1
		spawnShips({ state, empire, system, kind: "construction", count: 1 })
		spawnShips({ state, empire, system, kind: "construction", count: 1 })
		const idle = PROJECTS.idleShips({ state, empire, role: "construction" }).length
		expect(AI_RINGS.step({ state, empire })).toBe(false)
		entry.groups[0]!.count = RINGS.constants[0].aiMinPopAmount
		expect(AI_RINGS.step({ state, empire })).toBe(true)
		const site = state.megastructures.sites.find((row) => row.family === FAMILY)!
		expect(site.body).toBe(body)
		expect(PROJECTS.idleShips({ state, empire, role: "construction" }).length).toBe(idle - 1)
		expect(AI_RINGS.step({ state, empire })).toBe(false)
		const days = buildDays({ state, body })
		expect(days).toBeGreaterThanOrEqual(720)
		expect(days).toBeLessThan(720 + FLIGHT_DAYS)
		const made = RING_RECORDS.ofBody({ state, body })!
		expect(AI_RINGS.step({ state, empire })).toBe(true)
		expect(made.queue.map((order) => order.target)).toEqual(["ring-habitation"])
	})

	it("every kept ring module and building is reachable through the catalog", () => {
		for (const row of RINGS.ringModules) expect(STARBASE_CATALOG.module({ id: row.id }), row.id).toBe(row)
		for (const row of RINGS.ringBuildings) expect(STARBASE_CATALOG.building({ id: row.id }), row.id).toBe(row)
		expect(STARBASE_CATALOG.RING_LEVELS).toHaveLength(3)
	})
})
