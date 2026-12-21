import { afterAll, beforeAll, describe, expect, it } from "vitest"
import { AI_ASSEMBLY } from "@/model/starreach/ai/assembly"
import { COLONY } from "@/model/starreach/colonies"
import { BUILDINGS } from "@/model/starreach/colonies/buildings"
import { GROWTH } from "@/model/starreach/colonies/growth"
import { ECONOMY } from "@/model/starreach/economy"
import { EXPLAIN } from "@/model/starreach/explain"
import { GESTALT_ASSEMBLY } from "@/model/starreach/empire-types/gestalt/assembly"
import { MODIFIERS } from "@/model/starreach/modifiers"
import { STARBASE_RECORDS } from "@/model/starreach/starbases/records"
import { TABLES } from "@/model/starreach/tables"
import { STATIONS } from "@/model/starreach/territory/stations"
import { buildBase, clone, defaultEmpire, resetRegistry } from "./economy-fixture"

let base: ArrayBuffer

function withTraditions(state: ReturnType<typeof clone>, empire: number) {
	state.traditions[empire] = { trees: [], taken: [], perks: [], marks: [] }
	return state.traditions[empire]!
}

function homeOf(state: ReturnType<typeof clone>, empire: number) {
	return state.colonies.find((colony) => colony.empire === empire)!
}

describe("starreach pop assembly, automation and strategic resources", () => {
	beforeAll(() => {
		base = buildBase({ seed: "assembly-a", withSources: true })
	})
	afterAll(resetRegistry)

	it("strategic deposits carry their mine tech and nanites are not tradable", () => {
		const rows = new Map(TABLES.deposits().deposits.map((row) => [row.id, row]))
		expect(rows.get("zro-deposit-1")!.prerequisites).toEqual(["mine-zro"])
		expect(rows.get("living-metal-deposit")!.prerequisites).toEqual(["mine-living-metal"])
		expect(rows.get("dark-matter-deposit-1")!.prerequisites).toEqual(["mine-dark-matter"])
		const harvester = rows.get("nanite-harvester-deposit")!
		expect(harvester.produces).toEqual({ nanites: 0.1 })
		expect(harvester.station).toBe("mining")
		const market = TABLES.market().resources.map((row) => row.id)
		expect(market).toContain("living-metal")
		expect(market).not.toContain("nanites")
		const caps = TABLES.economy().constants[0].stockpileCaps
		expect(caps["living-metal"]).toBe(15000)
		expect(caps.nanites).toBeUndefined()
	})

	it("station income of a strategic deposit waits for its mine tech", () => {
		const state = clone(base)
		const empire = defaultEmpire({ state, kind: "regular" })
		const body = homeOf(state, empire).body
		state.worlds.deposits.deposits[body] = ["zro-deposit-1"]
		state.territory.stations.push({ empire, body })
		STATIONS.refresh({ state, empire })
		expect(state.stockpiles[empire]!.stationIncome["void-ore"]).toBe(0)
		state.techs[empire]!.push("mine-zro")
		STATIONS.refresh({ state, empire })
		expect(state.stockpiles[empire]!.stationIncome["void-ore"]).toBeGreaterThan(0)
	})

	it("a nanite harvester adds a 0.1 nanite deposit to mineral planets of its system and costs 4 energy a deposit", () => {
		const state = clone(base)
		const empire = defaultEmpire({ state, kind: "regular" })
		const body = homeOf(state, empire).body
		const system = state.worlds.bodies.system[body]!
		state.worlds.bodies.classId[body] = "barren"
		state.worlds.deposits.deposits[body] = []
		state.territory.stations.push({ empire, body })
		STATIONS.refresh({ state, empire })
		expect(state.stockpiles[empire]!.stationIncome.nanites).toBe(0)
		const before = state.stockpiles[empire]!.stationIncome.energy
		STARBASE_RECORDS.ensure({ state, system, empire }).buildings.push("nanite-harvester")
		STATIONS.refresh({ state, empire })
		expect(state.stockpiles[empire]!.stationIncome.nanites).toBeCloseTo(0.1, 6)
		expect(state.stockpiles[empire]!.stationIncome.energy).toBeCloseTo(before - 4, 6)
	})

	it("clone vats give 1.5, 3 and 4.5 growth points by cloning tradition", () => {
		const state = clone(base)
		const empire = defaultEmpire({ state, kind: "regular" })
		const colony = homeOf(state, empire)
		colony.buildings.push({ slot: "government", id: "clone-vats" })
		withTraditions(state, empire)
		expect(BUILDINGS.growthPoints({ state, colony })).toBe(1.5)
		withTraditions(state, empire).marks.push("cloning-adopt")
		expect(BUILDINGS.growthPoints({ state, colony })).toBe(3)
		state.traditions[empire]!.marks.push("genetics-efficient-cloning")
		expect(BUILDINGS.growthPoints({ state, colony })).toBe(4.5)
	})

	it("clone vats pay 15 food, doubled by a cloning tradition, and lithoids pay minerals", () => {
		const state = clone(base)
		const empire = defaultEmpire({ state, kind: "regular" })
		const colony = homeOf(state, empire)
		colony.buildings.push({ slot: "government", id: "clone-vats" })
		withTraditions(state, empire)
		expect(BUILDINGS.conditionalUpkeep({ state, colony })).toEqual({ food: 15 })
		state.traditions[empire]!.marks.push("cloning-adopt")
		expect(BUILDINGS.conditionalUpkeep({ state, colony })).toEqual({ food: 30 })
		state.species[empire]!.archetype = "lithoid"
		expect(BUILDINGS.conditionalUpkeep({ state, colony })).toEqual({ minerals: 30 })
	})

	it("clone vats add their growth points to the monthly logistic growth", () => {
		const plain = clone(base)
		const vats = clone(base)
		const empire = defaultEmpire({ state: plain, kind: "regular" })
		for (const state of [plain, vats]) {
			const colony = homeOf(state, empire)
			colony.groups = [{ speciesId: empire, stratum: "full", ethic: "", count: 1000 }]
		}
		homeOf(vats, empire).buildings.push({ slot: "government", id: "clone-vats" })
		GROWTH.month({ state: plain })
		GROWTH.month({ state: vats })
		const gained = COLONY.totalPops({ groups: homeOf(vats, empire).groups }) - COLONY.totalPops({ groups: homeOf(plain, empire).groups })
		const colony = homeOf(vats, empire)
		const mods = COLONY.groupMods({ state: vats, colony, group: colony.groups[0]!, base: COLONY.modifiers({ state: vats, colony: colony.id }) }) as Record<string, number | undefined>
		expect(gained).toBeCloseTo(1.5 * (1 + (mods["pop-growth"] ?? 0) + (mods["founder-growth"] ?? 0)), 4)
	})

	it("the organic growth breakdown adds up to the month's growth and names each technology", () => {
		const state = clone(base)
		const empire = defaultEmpire({ state, kind: "regular" })
		const colony = homeOf(state, empire)
		colony.groups = [{ speciesId: empire, stratum: "full", ethic: "", count: 1000 }]
		if (!state.techs[empire]!.includes("genome-mapping")) state.techs[empire]!.push("genome-mapping")
		MODIFIERS.invalidate()
		const lines = EXPLAIN.lines({ state, scope: { kind: "colony", colony: colony.id }, key: "organic-pop-growth" })
		expect(lines.some((line) => line.source === "Population Surge I" && line.value > 0)).toBe(true)
		expect(lines.some((line) => line.source === "Technology")).toBe(false)
		expect(MODIFIERS.sumOf(lines)).toBeGreaterThan(0)
		const before = COLONY.totalPops({ groups: colony.groups })
		GROWTH.month({ state })
		expect(COLONY.totalPops({ groups: colony.groups }) - before).toBeCloseTo(MODIFIERS.sumOf(lines), 6)
	})

	it("the machine assembly breakdown adds up to the month's assembly", () => {
		const state = clone(base)
		const empire = state.empireTypes.findIndex((type) => type.kind === "machine")
		const colony = homeOf(state, empire)
		colony.report.filled.roboticist = 100
		const lines = EXPLAIN.lines({ state, scope: { kind: "colony", colony: colony.id }, key: "pop-assembly" })
		expect(lines.find((line) => line.source === "Replicator jobs")!.value).toBeGreaterThan(0)
		expect(MODIFIERS.sumOf(lines)).toBeCloseTo(GROWTH.assemblyAmount({ state, colony, points: GESTALT_ASSEMBLY.points({ state, colony }) }), 6)
	})

	it("filled replicator jobs of a machine plant add one assembly point each", () => {
		const state = clone(base)
		const empire = state.empireTypes.findIndex((type) => type.kind === "machine")
		expect(empire).toBeGreaterThanOrEqual(0)
		const colony = homeOf(state, empire)
		const speed = (COLONY.modifiers({ state, colony: colony.id }) as Record<string, number | undefined>)["assembly-speed"] ?? 0
		colony.report.filled.roboticist = 0
		const alone = GESTALT_ASSEMBLY.points({ state, colony })
		colony.report.filled.roboticist = 100
		expect(GESTALT_ASSEMBLY.points({ state, colony }) - alone).toBeCloseTo(1 + speed, 6)
		expect(TABLES.economy().buildings.find((row) => row.id === "machine-assembly-plant")!.jobs).toEqual({ roboticist: 100 })
	})

	it("an automation building takes its share of the job off the pops and charges energy per automated workforce", () => {
		const plain = clone(base)
		const automated = clone(base)
		const empire = defaultEmpire({ state: plain, kind: "regular" })
		const colony = homeOf(automated, empire)
		colony.buildings.push({ slot: "government", id: "automation-miner-1" })
		const mods = MODIFIERS.of({ state: automated, scope: { kind: "colony", colony: colony.id } }) as Record<string, number | undefined>
		expect(mods["job-automation:miner"]).toBe(0.25)
		ECONOMY.month({ state: plain })
		ECONOMY.month({ state: automated })
		const capacity = homeOf(plain, empire).report.capacity.miner
		expect(homeOf(automated, empire).report.filled.miner).toBeCloseTo(homeOf(plain, empire).report.filled.miner - capacity * 0.25, 6)
		const energyUpkeep = TABLES.economy().buildings.find((row) => row.id === "automation-miner-1")!.upkeep.energy! * (1 + (mods["building-upkeep:energy"] ?? 0))
		const automationUpkeep = (capacity * 0.25) / 100 * TABLES.economy().constants[0].automationUpkeep.worker
		const delta = plain.stockpiles[empire]!.net.energy - automated.stockpiles[empire]!.net.energy
		expect(delta).toBeGreaterThan(energyUpkeep + automationUpkeep - 1)
		expect(delta).toBeLessThanOrEqual(energyUpkeep + automationUpkeep + 1e-6)
	})

	it("the nanite transmuter only makes its crystals, motes and gases while nanites last", () => {
		const idle = clone(base)
		const fed = clone(base)
		const empire = defaultEmpire({ state: idle, kind: "regular" })
		for (const state of [idle, fed]) homeOf(state, empire).buildings.push({ slot: "government", id: "nanite-transmuter" })
		fed.stockpiles[empire]!.resources.nanites = 10
		ECONOMY.month({ state: idle })
		ECONOMY.month({ state: fed })
		expect(idle.stockpiles[empire]!.net["lattice-crystals"]).toBe(0)
		expect(fed.stockpiles[empire]!.net["lattice-crystals"]).toBe(5)
		expect(fed.stockpiles[empire]!.net.nanites).toBe(-2)
	})

	it("the AI queues clone vats once cloning is known and machine plants for machine empires", () => {
		const state = clone(base)
		const empire = defaultEmpire({ state, kind: "regular" })
		const stock = state.stockpiles[empire]!
		stock.resources.minerals = 5000
		stock.net.food = 100
		stock.net.energy = 100
		homeOf(state, empire).groups[0]!.count = 1000
		state.techs[empire]!.push("cloning")
		AI_ASSEMBLY.step({ state })
		expect(homeOf(state, empire).queue.some((item) => item.target === "clone-vats")).toBe(true)
		const machine = state.empireTypes.findIndex((type) => type.kind === "machine")
		const machineStock = state.stockpiles[machine]!
		machineStock.resources.minerals = 5000
		machineStock.net.energy = 100
		homeOf(state, machine).groups[0]!.count = 1000
		AI_ASSEMBLY.step({ state })
		expect(homeOf(state, machine).queue.some((item) => item.target === "machine-assembly-plant")).toBe(true)
	})
})
