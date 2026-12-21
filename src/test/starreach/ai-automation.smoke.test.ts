import { afterAll, beforeAll, describe, expect, it } from "vitest"
import { AI_AUTOMATION } from "@/model/starreach/ai/economy/automation"
import { AI_DESIGNATION } from "@/model/starreach/ai/economy/designation"
import { BUILDINGS } from "@/model/starreach/colonies/buildings"
import type { Colony } from "@/model/starreach/colonies/types"
import { CONDITIONS } from "@/model/starreach/conditions"
import { STARREACH_GENERATION } from "@/model/starreach/generation"
import { COLONY_CONTEXT } from "@/model/starreach/sectors/context"
import { SECTOR_RECORDS } from "@/model/starreach/sectors/records"
import { STATE } from "@/model/starreach/state"
import type { GameState } from "@/model/starreach/state/types"
import { TABLES } from "@/model/starreach/tables"
import { REGISTRY } from "@/model/starreach/tick/registry"
import { freshColony } from "./ai-colony-fixture"
import { resetRegistry } from "./economy-fixture"

const AUTOMATION = TABLES.automation()
const ECONOMY = TABLES.economy()
const SETTINGS = AUTOMATION.constants[0]
const CAPS = ECONOMY.constants[0]
const STOCK = 5000

let base: ArrayBuffer

type Setup = { state: GameState; colony: Colony }

function grant({
	state,
	buildings,
}: {
	state: GameState
	buildings: string[]
}): void {
	const techs = state.techs[0]!
	const needed = [
		...buildings.flatMap((id) => BUILDINGS.row(id)!.prerequisites),
		...ECONOMY.zoneSlots.flatMap((slot) => slot.prerequisites),
	]
	for (const tech of needed) if (!techs.includes(tech)) techs.push(tech)
}

function colonyOf({
	designation,
	buildings = [],
}: {
	designation: string
	buildings?: string[]
}): Setup {
	const { state, colony } = freshColony({ base, designation })
	grant({ state, buildings })
	const resources = state.stockpiles[0]!.resources
	for (const resource of Object.keys(resources) as (keyof typeof resources)[])
		resources[resource] = STOCK
	colony.report.unemployed = [400]
	return { state, colony }
}

function proposed({ state, colony }: Setup): [string, string] | undefined {
	const command = AI_AUTOMATION.propose({ state, colony })
	if (command === undefined) return undefined
	if (command.kind === "queue-district") return [command.kind, command.district]
	if (command.kind === "queue-zone") return [command.kind, command.zone]
	if (command.kind === "queue-building" || command.kind === "upgrade-building")
		return [command.kind, command.building]
	return [command.kind, ""]
}

describe("starreach colony automation", () => {
	beforeAll(() => {
		REGISTRY.installAll()
		base = STATE.serialize(
			STARREACH_GENERATION.create({ seed: "ai-automation", shape: "spiral_2" }),
		)
	})
	afterAll(resetRegistry)

	it("reads the file defines and rules", () => {
		expect(SETTINGS).toMatchObject({
			upgradeScoreMult: 2,
			districtPreference: 1,
			zoneSwapAffinityDelta: 0.5,
			zoneSwapBuildingLossPenalty: 0.2,
			zoneSwapRatchetMult: 1.5,
			unemploymentThreshold: 50,
			civiliansThreshold: 50,
		})
		expect(CAPS.aiFreeJobsDistrictBuildCap).toBe(200)
		expect(CAPS.aiFreeJobsBuildingBuildCap).toBe(1000)
	})

	it("enables the fortress automation on a bastion world", () => {
		const setup = colonyOf({ designation: "bastion-world" })
		const row = AUTOMATION.automations.find((item) => item.id === "fortress")!
		expect(CONDITIONS.evaluate({
			predicate: row.available,
			context: COLONY_CONTEXT.of(setup),
		})).toBe(true)
		expect(row.zones).toContain("fortress")
	})

	it("requires monthly energy above two for a penal world's first precinct house", () => {
		const setup = colonyOf({ designation: "penal-world" })
		const entry = AUTOMATION.automations.find((row) => row.id === "penal")!
			.buildings.find((item) => item.building === "precinct-house")!
		const available = () => CONDITIONS.evaluate({
			predicate: entry.available,
			context: COLONY_CONTEXT.of(setup),
		})
		const net = setup.state.stockpiles[setup.colony.empire]!.net
		net.energy = 2
		expect(available()).toBe(false)
		net.energy = 3
		expect(available()).toBe(true)
	})

	it("proposes the district, then the zone, then the building of the designation's file", () => {
		const { state, colony } = colonyOf({
			designation: "power-world",
			buildings: ["energy-grid"],
		})
		expect(proposed({ state, colony })).toEqual(["queue-district", "generator"])
		colony.districts.generator = 2
		expect(proposed({ state, colony })).toEqual(["queue-zone", "energy"])
		colony.zones.energy = "energy"
		expect(proposed({ state, colony })).toEqual([
			"queue-building",
			"energy-grid",
		])
	})

	it("proposes the research-unity zone for an empty city slot of a capital world, after the industrial zone", () => {
		const { state, colony } = colonyOf({ designation: "capital-world" })
		colony.zones["city-1"] = ""
		colony.zones["city-2"] = ""
		colony.districts.city = 2
		expect(proposed({ state, colony })).toEqual(["queue-zone", "industrial"])
		colony.zones["city-2"] = "industrial"
		expect(proposed({ state, colony })).toEqual([
			"queue-zone",
			"research-unity",
		])
	})

	it("skips a district whose designation has none left and falls to the next item", () => {
		const { state, colony } = colonyOf({ designation: "ore-world" })
		colony.districts.mining = 2
		state.worlds.deposits.miningCap[colony.body] = 2
		expect(proposed({ state, colony })).toEqual(["queue-zone", "minerals"])
	})

	it("prefers a building to a district when several building slots are open and one fits", () => {
		const { state, colony } = colonyOf({
			designation: "urban-hub",
			buildings: ["commercial-zone"],
		})
		colony.districts.city = 1
		colony.zones["city-1"] = "trade"
		expect(proposed({ state, colony })).toEqual([
			"queue-building",
			"commercial-zone",
		])
	})

	it("honours a building's planet limit and counts upgrade tiers toward it", () => {
		const { state, colony } = colonyOf({
			designation: "lab-world",
			buildings: [
				"institute",
				"research-efficiency-1",
				"research-upkeep-1",
				"engineering-facility-1",
				"physics-lab-2",
				"physics-lab-1",
				"biolab-1",
			],
		})
		colony.districts.city = 2
		colony.zones["city-1"] = "research"
		colony.zones["city-2"] = "research-physics"
		expect(proposed({ state, colony })).toEqual(["queue-building", "institute"])
		colony.buildings.push({ slot: "city-1", id: "institute" })
		colony.buildings.push({ slot: "city-1", id: "research-efficiency-1" })
		colony.buildings.push({ slot: "city-1", id: "research-upkeep-1" })
		colony.buildings.push({ slot: "city-2", id: "engineering-facility-1" })
		colony.buildings.push({ slot: "city-2", id: "physics-lab-2" })
		expect(BUILDINGS.row("institute")!.planetLimit).toBe(1)
		expect(proposed({ state, colony })).toEqual(["queue-building", "biolab-1"])
	})

	it("upgrades a built tier in place before it builds a new building", () => {
		const { state, colony } = colonyOf({
			designation: "lab-world",
			buildings: [
				"physics-lab-2",
				"physics-lab-1",
				"institute",
				"supercomputer",
				"research-efficiency-1",
				"research-upkeep-1",
				"engineering-facility-1",
			],
		})
		colony.districts.city = 2
		colony.zones["city-1"] = "research"
		colony.buildings.push({ slot: "city-1", id: "physics-lab-1" })
		for (const id of [
			"institute",
			"supercomputer",
			"research-efficiency-1",
			"research-upkeep-1",
			"engineering-facility-1",
		])
			colony.buildings.push({ slot: "city-1", id })
		colony.zones["city-2"] = "research-physics"
		expect(proposed({ state, colony })).toEqual([
			"upgrade-building",
			"physics-lab-2",
		])
	})

	it("offers a file entry only while its available block holds", () => {
		const { state, colony } = colonyOf({ designation: "workshop-world" })
		const entry = AUTOMATION.automations
			.find((row) => row.id === "factory")!
			.buildings.find((item) => item.building === "factory-1")!
		colony.zones["city-1"] = "trade"
		expect(
			CONDITIONS.evaluate({
				predicate: entry.available,
				context: COLONY_CONTEXT.of({ state, colony }),
			}),
		).toBe(false)
		colony.zones["city-1"] = "factory"
		expect(
			CONDITIONS.evaluate({
				predicate: entry.available,
				context: COLONY_CONTEXT.of({ state, colony }),
			}),
		).toBe(true)
	})

	it("accounts for the production of an installed zone when expanding a district", () => {
		const { state, colony } = colonyOf({ designation: "lab-world" })
		colony.districts.city = 1
		colony.zones["city-1"] = "research"
		colony.zones["city-2"] = "research"
		expect(
			AI_AUTOMATION.proposeFor({ state, colony, goal: "physics" }),
		).toMatchObject({ kind: "queue-district", district: "city" })
	})

	it("swaps a zone whose designation affinity is lower by the file delta", () => {
		const { state, colony } = colonyOf({ designation: "lab-world" })
		colony.districts.city = 2
		colony.zones["city-1"] = "trade"
		colony.zones["city-2"] = "unity"
		expect(proposed({ state, colony })).toEqual(["queue-zone", "research"])
	})

	it("does not swap once the slot's buildings cost the candidate its affinity lead", () => {
		const { state, colony } = colonyOf({ designation: "lab-world" })
		colony.districts.city = 2
		colony.zones["city-1"] = "trade"
		colony.zones["city-2"] = "unity"
		for (const id of ["commercial-zone", "commercial-zone", "commercial-zone"])
			colony.buildings.push({ slot: "city-1", id })
		const swap = AI_AUTOMATION.propose({ state, colony })
		expect(
			swap?.kind === "queue-zone" &&
				swap.zone === "research" &&
				swap.slot === "city-1",
		).toBe(false)
	})

	it("does not swap between zones of equal affinity", () => {
		const { state, colony } = colonyOf({ designation: "smelter-world" })
		colony.districts.city = 2
		colony.zones["city-1"] = "foundry"
		colony.zones["city-2"] = "foundry"
		const command = AI_AUTOMATION.propose({ state, colony })
		expect(command?.kind === "queue-zone").toBe(false)
	})

	it("builds no district above the free-jobs district cap", () => {
		const { state, colony } = colonyOf({ designation: "power-world" })
		colony.report.openJobs = CAPS.aiFreeJobsDistrictBuildCap
		expect(proposed({ state, colony })).toEqual(["queue-district", "generator"])
		colony.report.openJobs = CAPS.aiFreeJobsDistrictBuildCap + 1
		expect(proposed({ state, colony })).toBeUndefined()
	})

	it("builds no building above the free-jobs building cap or below the civilians threshold", () => {
		const { state, colony } = colonyOf({
			designation: "power-world",
			buildings: ["energy-grid"],
		})
		colony.districts.generator = 2
		colony.zones.energy = "energy"
		colony.report.openJobs = CAPS.aiFreeJobsBuildingBuildCap
		expect(proposed({ state, colony })).toEqual([
			"queue-building",
			"energy-grid",
		])
		colony.report.openJobs = CAPS.aiFreeJobsBuildingBuildCap + 1
		expect(proposed({ state, colony })).toBeUndefined()
		colony.report.openJobs = 0
		colony.report.unemployed = [SETTINGS.civiliansThreshold - 1]
		expect(proposed({ state, colony })).toBeUndefined()
		colony.report.unemployed = [SETTINGS.civiliansThreshold]
		expect(proposed({ state, colony })).toEqual([
			"queue-building",
			"energy-grid",
		])
	})

	it("names the amenity building with the most amenities below the file amenity limit, ignoring the automation file", () => {
		const { state, colony } = colonyOf({ designation: "power-world" })
		colony.groups[0]!.count = 20
		colony.report.unemployed = [0]
		colony.stability.amenities = 0
		colony.stability.use = 600
		const command = AI_AUTOMATION.amenityProposal({ state, colony })
		expect(command?.kind === "queue-building" && command.building).toBe(
			"luxury-residence",
		)
		colony.stability.amenities = 5000
		expect(AI_AUTOMATION.amenityProposal({ state, colony })).toBeUndefined()
	})

	it("skips a candidate that needs a strategic resource the empire lacks and offers the next one", () => {
		const { state, colony } = colonyOf({
			designation: "lab-world",
			buildings: ["institute", "engineering-facility-1"],
		})
		colony.districts.city = 2
		colony.zones["city-1"] = "research"
		expect(proposed({ state, colony })).toEqual(["queue-building", "institute"])
		state.stockpiles[0]!.resources["nebular-gas"] = 0
		expect(proposed({ state, colony })).toEqual([
			"queue-building",
			"engineering-facility-1",
		])
		state.stockpiles[0]!.resources.minerals = 0
		expect(proposed({ state, colony })).toEqual([
			"queue-building",
			"engineering-facility-1",
		])
	})

	it("reads a gestalt colony's unemployed pops against its vacancies, not as civilians", () => {
		const { state, colony } = colonyOf({
			designation: "power-world",
			buildings: ["energy-grid"],
		})
		colony.districts.generator = 2
		colony.zones.energy = "energy"
		state.empireTypes[0] = { ...state.empireTypes[0]!, kind: "hive" }
		colony.report.unemployed = [SETTINGS.unemploymentThreshold]
		expect(proposed({ state, colony })).toBeUndefined()
		colony.report.unemployed = [SETTINGS.unemploymentThreshold + 1]
		expect(proposed({ state, colony })).toEqual([
			"queue-building",
			"energy-grid",
		])
		colony.report.openJobs = 10
		expect(proposed({ state, colony })).toBeUndefined()
		state.empireTypes[0] = { ...state.empireTypes[0]!, kind: "regular" }
		expect(proposed({ state, colony })).toEqual([
			"queue-building",
			"energy-grid",
		])
	})

	it("proposes only items that produce a deficit resource when asked to fix it", () => {
		const { state, colony } = colonyOf({ designation: "admin-seat" })
		expect(proposed({ state, colony })).toEqual(["queue-district", "city"])
		colony.districts.city = 1
		expect(proposed({ state, colony })).toEqual(["queue-zone", "unity"])
		colony.groups[0]!.count = 100000
		expect(AI_AUTOMATION.housingShort({ state, colony })).toBe(true)
		expect(proposed({ state, colony })).toEqual(["queue-district", "city"])
		colony.groups[0]!.count = 100
		expect(
			AI_AUTOMATION.proposeFor({ state, colony, goal: "unity" }),
		).toMatchObject({ kind: "queue-zone", zone: "unity" })
		expect(
			AI_AUTOMATION.proposeFor({ state, colony, goal: "physics" }),
		).toBeUndefined()
	})

	it("is inert for a colony with no designation row", () => {
		const { state, colony } = colonyOf({ designation: "" })
		expect(AI_AUTOMATION.propose({ state, colony })).toBeUndefined()
		expect(AI_AUTOMATION.focus({ state, colony }).size).toBe(0)
	})

	it("derives the resources each file's zones produce", () => {
		const { state, colony } = colonyOf({ designation: "lab-world" })
		expect([...AI_AUTOMATION.focus({ state, colony })].sort()).toEqual([
			"engineering",
			"physics",
			"society",
		])
		const unity = colonyOf({ designation: "admin-seat" })
		expect([...AI_AUTOMATION.focus(unity)]).toEqual(["unity"])
	})

	it("sets a designation by hand for a goal no colony serves, once per colony", () => {
		const { state, colony } = colonyOf({ designation: "urban-hub" })
		const record = SECTOR_RECORDS.ofColony({ state, colony: colony.id })!
		record.chosen = ""
		for (const other of state.colonies)
			if (other.empire === 0 && other.id !== colony.id)
				SECTOR_RECORDS.ofColony({ state, colony: other.id })!.designation =
					"power-world"
		AI_DESIGNATION.assign({ state, empire: 0, goals: ["physics"] })
		expect([record.chosen, record.designation]).toEqual([
			"lab-world",
			"lab-world",
		])
		AI_DESIGNATION.assign({ state, empire: 0, goals: ["unity"] })
		expect(record.chosen).toBe("lab-world")
	})
})
