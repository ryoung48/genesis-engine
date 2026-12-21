import { mkdirSync, writeFileSync } from "node:fs"
import { afterAll, beforeAll, describe, expect, it } from "vitest"
import { COLONY } from "@/model/starreach/colonies"
import { ECONOMY } from "@/model/starreach/economy"
import { JOB_VARIANTS } from "@/model/starreach/economy/job-variants"
import type { ResourceId } from "@/model/starreach/economy/types"
import { PANELS } from "@/model/starreach/panels"
import { TICK } from "@/model/starreach/tick"
import {
	buildBase,
	clone,
	installEconomy,
	pinnedEmpire,
	resetRegistry,
} from "./economy-fixture"

const SEEDS = ["econ-a", "econ-b", "econ-c"]
const EXPECTED_NET: Partial<Record<ResourceId, number>> = {
	food: -20,
	minerals: 12,
	alloys: 8.75,
	"consumer-goods": 4.85,
	energy: 47.715,
	trade: 16.715,
	physics: 11.2,
	society: 11.2,
	engineering: 11.2,
	unity: 29.4,
	influence: 3,
}
const STATS: Record<string, unknown> = {}

let base: ArrayBuffer

describe("starreach economy", () => {
	beforeAll(() => {
		base = buildBase({ seed: SEEDS[0]!, withSources: false })
	})

	afterAll(() => {
		resetRegistry()
		mkdirSync("stats/starreach", { recursive: true })
		writeFileSync(
			"stats/starreach/economy.json",
			JSON.stringify(STATS, null, 2),
		)
	})

	it("seeds every empire with the starting capital", () => {
		const state = clone(base)
		expect(state.colonies.length).toBe(15)
		expect(state.stockpiles.length).toBe(15)
		for (const colony of state.colonies) {
			expect(colony.capitalTier).toBe(1)
			if (state.empireTypes[colony.empire]!.origin === "default") {
				expect(colony.districts).toEqual({
					city: 2,
					generator: 3,
					farming:
						state.species[colony.empire]!.archetype === "biological" ? 4 : 3,
					mining:
						state.species[colony.empire]!.archetype === "biological" ? 2 : 3,
				})
				expect(COLONY.totalPops({ groups: colony.groups })).toBe(5200)
				if (state.empireTypes[colony.empire]!.kind === "regular") {
					expect(state.worlds.deposits.blockers[colony.body]).toEqual([
						"decrepit-dwellings",
						"failing-infrastructure",
						"failing-infrastructure",
					])
					expect(state.worlds.deposits.districtSlots[colony.body]).toBe(
						state.worlds.bodies.size[colony.body]! - 3,
					)
				}
			}
			expect(state.worlds.bodies.homeEmpire[colony.body]).toBe(colony.empire)
			for (const district of COLONY.DISTRICT_TYPES) {
				expect(
					COLONY.districtCap({ state, colony: colony.id, district }),
				).toBeGreaterThanOrEqual(colony.districts[district])
			}
		}
	})

	it("starting capital with Catalytic Processing and no global modifiers matches the DP5 job and income math", () => {
		const state = clone(base)
		const empire = pinnedEmpire({ state })
		const colony = state.colonies.find(
			(candidate) => candidate.empire === empire,
		)!
		state.governments[empire]!.civics = ["catalytic-processing"]
		colony.buildings = colony.buildings.slice(0, 3)
		ECONOMY.month({ state })
		const jobs = Object.values(colony.report.capacity).reduce(
			(sum, value) => sum + value,
			0,
		)
		expect(colony.report.housing).toBe(4000)
		expect(jobs / 100).toBeCloseTo(31, 6)
		expect(colony.report.openJobs / 100).toBeCloseTo(0, 6)
		expect(colony.report.unemployed[0]! / 100).toBeCloseTo(21, 6)
		expect(colony.report.filled.clerk / 100).toBeCloseTo(0, 6)
		const net = state.stockpiles[empire]!.net
		for (const [resource, expected] of Object.entries(EXPECTED_NET)) {
			expect(net[resource as ResourceId], resource).toBeCloseTo(expected, 2)
		}
		STATS.startingNet = net
		STATS.startingReport = colony.report
	})

	it("Superstitious Beliefs adds one Unity per full Politician job", () => {
		const state = clone(base)
		const empire = pinnedEmpire({ state })
		const colony = state.colonies.find(
			(candidate) => candidate.empire === empire,
		)!
		state.governments[empire]!.civics = []
		ECONOMY.month({ state })
		const baseline = state.stockpiles[empire]!.net.unity
		state.governments[empire]!.civics = ["superstitious-beliefs"]
		ECONOMY.month({ state })
		expect(colony.report.filled.politician).toBeGreaterThan(0)
		expect(state.stockpiles[empire]!.net.unity - baseline).toBeCloseTo(
			colony.report.filled.politician / 100,
			6,
		)
	})

	it("Merchant Guilds turns politicians into merchants: -1.5 unity and +6 trade per job", () => {
		const state = clone(base)
		const empire = pinnedEmpire({ state })
		const colony = state.colonies.find((candidate) => candidate.empire === empire)!
		const government = state.governments[empire]!
		const title = () => JOB_VARIANTS.names({ state, colony }).get("politician")
		const merchant = () => JOB_VARIANTS.amounts({ state, colony }).get("politician")
		government.civics = []
		expect(title()).toBeUndefined()
		expect(merchant()).toBeUndefined()
		government.civics = ["merchant-guilds"]
		expect(title()).toBe("merchant")
		expect(merchant()?.produces).toEqual({ unity: -1.5, trade: 6 })
		government.civics = ["merchant-guilds", "aristocratic-elite"]
		expect(title()).toBe("noble-merchant")
		ECONOMY.month({ state })
		const jobs = PANELS.of({ state, empire, panel: "colony", subject: colony.id }).sections.find((section) => section.heading === "Jobs")!
		const shown = JSON.stringify(jobs.rows).toLowerCase()
		expect(shown).toContain("noble merchant")
		expect(shown).not.toContain("politician")
	})

	it("finished branch office buildings make merchants, and a penal colony has wardens", () => {
		const state = clone(base)
		const empire = pinnedEmpire({ state })
		const colony = state.colonies.find((candidate) => candidate.empire === empire)!
		state.governments[empire]!.civics = []
		const title = () => JOB_VARIANTS.names({ state, colony }).get("politician")
		const office = { id: 1, owner: empire + 1, colony: colony.id, building: "", buildLeft: 0, value: 0, legal: true, since: 0, closeDay: -1 }
		state.branchOffices.offices = [office]
		expect(title()).toBeUndefined()
		for (const building of ["corporate-embassy", "disinformation-center", "imperial-concession-port"]) {
			Object.assign(office, { building, buildLeft: 3 })
			expect(title(), building).toBeUndefined()
			office.buildLeft = 0
			expect(title(), building).toBe("merchant")
			expect(JOB_VARIANTS.amounts({ state, colony }).get("politician")?.produces).toEqual({ unity: -1.5, trade: 6 })
		}
		office.building = "corporate-clinics"
		expect(title()).toBeUndefined()
		expect(JOB_VARIANTS.amounts({ state, colony }).get("healthcare")?.amenities).toBe(100)
		state.sectors.colonies[colony.id]!.designation = "penal-world"
		expect(title()).toBe("warden")
	})

	it("a food deficit stops growth", () => {
		const grown = clone(base)
		grown.colonies[0]!.groups[0]!.count = 2600
		ECONOMY.month({ state: grown })
		const starved = clone(base)
		starved.colonies[0]!.groups[0]!.count = 2600
		starved.colonies[0]!.districts.farming = 0
		ECONOMY.month({ state: starved })
		expect(starved.stockpiles[0]!.net.food).toBeLessThan(0)
		starved.stockpiles[0]!.resources.food = 0
		ECONOMY.month({ state: starved })
		expect(starved.stockpiles[0]!.deficits.food).toBe(true)
		const before = COLONY.totalPops({ groups: starved.colonies[0]!.groups })
		ECONOMY.month({ state: starved })
		expect(COLONY.totalPops({ groups: starved.colonies[0]!.groups })).toBe(
			before,
		)
		expect(
			COLONY.totalPops({ groups: grown.colonies[0]!.groups }),
		).toBeGreaterThan(2600)
	})

	it("growth on a 100% world takes 100 pops to over 120 within 8 years at LOGISTIC_POP_GROWTH_R 0.0025", () => {
		const state = clone(base)
		state.colonies[0]!.groups[0]!.count = 100
		for (let months = 1; months <= 96; months++) ECONOMY.month({ state })
		const pops = COLONY.totalPops({ groups: state.colonies[0]!.groups })
		STATS.growth = { start: 100, popsAtEightYears: pops }
		expect(pops).toBeGreaterThan(120)
		expect(pops).toBeLessThan(140)
	})

	it("runs deterministically through the clock for several years", () => {
		installEconomy({ withSources: false })
		const first = clone(base)
		const second = clone(base)
		TICK.advance({ state: first, days: 5 * TICK.DAYS_PER_YEAR })
		TICK.advance({ state: second, days: 5 * TICK.DAYS_PER_YEAR })
		expect(first.stockpiles).toEqual(second.stockpiles)
		expect(first.colonies).toEqual(second.colonies)
		STATS.fiveYears = first.stockpiles
			.slice(0, 3)
			.map((stock) => stock.resources)
	})
})
