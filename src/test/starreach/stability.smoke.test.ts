import { mkdirSync, writeFileSync } from "node:fs"
import { afterAll, beforeAll, describe, expect, it } from "vitest"
import { ECONOMY } from "@/model/starreach/economy"
import { COLONY } from "@/model/starreach/colonies"
import { MODIFIERS } from "@/model/starreach/modifiers"
import { STABILITY } from "@/model/starreach/stability"
import type { GameState } from "@/model/starreach/state/types"
import { REGISTRY } from "@/model/starreach/tick/registry"
import { buildRegularBase, clone, pinnedEmpire, resetRegistry } from "./economy-fixture"

const STATS: Record<string, unknown> = {}

let base: ArrayBuffer

function install(withSources: boolean): void {
	REGISTRY.install({
		domains: [
			...(withSources ? [REGISTRY.REGISTRATIONS.empire] : []),
			REGISTRY.REGISTRATIONS.stability,
			REGISTRY.REGISTRATIONS.economy,
			REGISTRY.REGISTRATIONS.pops,
		],
	})
}

function measure(state: GameState) {
	STABILITY.month({ state })
	return state.colonies[0]!.stability
}

function modifiersOf(state: GameState): Record<string, number> {
	return MODIFIERS.of({ state, scope: { kind: "colony", colony: 0 } }) as Record<string, number>
}

describe("starreach stability", () => {
	beforeAll(() => {
		install(false)
		base = buildRegularBase({ seed: "stability-a", withSources: false })
		install(false)
	})

	afterAll(() => {
		resetRegistry()
		mkdirSync("stats/starreach", { recursive: true })
		writeFileSync("stats/starreach/stability.json", JSON.stringify(STATS, null, 2))
	})

	it("the starting capital has amenities 5150, use 3600, happiness 0.6109 and stability 47.62 without the capital designation", () => {
		const state = clone(base)
		const empire = pinnedEmpire({ state })
		state.governments[empire]!.ethics = []
		STABILITY.month({ state })
		const report = state.colonies.find((colony) => colony.empire === empire)!.stability
		STATS.capital = report
		expect(report.amenities).toBeCloseTo(1000 + 2 * 300 + 2 * 1250 + 2100 * 0.5, 0)
		expect(report.use).toBeCloseTo(3600, 0)
		expect(report.happiness).toBeCloseTo(0.6109, 3)
		expect(report.value).toBeCloseTo(47.62, 1)
	})

	it("a 100-pop shelter colony with its two colonist jobs sits near stability 62, a 200-pop one near 76", () => {
		const state = clone(base)
		const colony = state.colonies[0]!
		colony.capitalTier = 0
		for (const district of COLONY.DISTRICT_TYPES) colony.districts[district] = 0
		for (const slot of COLONY.ZONE_SLOTS) colony.zones[slot] = ""
		colony.buildings = []
		colony.groups = [{ speciesId: 0, stratum: "full", ethic: "", count: 100 }]
		const small = { ...measure(state) }
		colony.groups[0]!.count = 200
		const large = { ...measure(state) }
		STATS.shelter = { small, large }
		expect(small.amenities).toBeCloseTo(800, 0)
		expect(small.use).toBeCloseTo(600, 0)
		expect(small.value).toBeCloseTo(62, 0)
		expect(large.amenities).toBeCloseTo(1300, 0)
		expect(large.use).toBeCloseTo(700, 0)
		expect(large.value).toBeCloseTo(76.3, 0)
	})

	it("colony happiness weights each pop by its political power: limited-citizenship pops (-0.1 happiness, x0.5 power) pull it less than their headcount", () => {
		const state = clone(base)
		const colony = state.colonies[0]!
		colony.capitalTier = 0
		for (const district of COLONY.DISTRICT_TYPES) colony.districts[district] = 0
		for (const slot of COLONY.ZONE_SLOTS) colony.zones[slot] = ""
		colony.buildings = []
		colony.groups = [
			{ speciesId: 0, stratum: "full", ethic: "", count: 100 },
			{ speciesId: 1, stratum: "residence", ethic: "", count: 100 },
		]
		const empire = colony.empire
		state.rights = state.rights.filter((row) => !(row.empire === empire && row.species === 1))
		state.rights.push({ empire, species: 1, citizenship: "residence", livingStandard: "normal", purge: "normal", integration: "no-integration" })
		const report = measure(state)
		const [full, limited] = report.groupHappiness as [number, number]
		STATS.politicalPower = { full, limited, colony: report.happiness }
		expect(full).toBeGreaterThan(limited)
		expect(report.happiness).toBeGreaterThan((full + limited) / 2)
		expect(report.happiness).toBeCloseTo(((full * 1 + limited * 0.5) / 1.5), 2)
	})

	it("a consumer-goods deficit flag no longer lowers happiness (the shortage situation does)", () => {
		const state = clone(base)
		const before = measure(state).happiness
		state.stockpiles[0]!.deficits["consumer-goods"] = true
		const after = measure(state).happiness
		STATS.consumerGoodsDeficit = { before, after }
		expect(after).toBe(before)
	})

	it("the housing penalty scales from 0 at housing equal to need to -20 at half the need, and a capital at its cap takes none", () => {
		const state = clone(base)
		const colony = state.colonies[0]!
		const housing = COLONY.housing({ state, colony: 0 })
		colony.groups[0]!.count = housing - 1
		const under = measure(state).value
		colony.groups[0]!.count = housing
		const at = { ...measure(state) }
		for (const district of ["generator", "mining", "farming"] as const) colony.districts[district] = 0
		const reduced = COLONY.housing({ state, colony: 0 })
		const over = { ...measure(state) }
		const expected = (-20 * (1 - reduced / housing)) / 0.5
		STATS.housing = { housing, reduced, under, at: at.value, over: over.value, expected }
		expect(at.value - under).toBeCloseTo(0, 1)
		const happinessEffect = (happiness: number) => (happiness < 0.5 ? (-50 * (0.5 - happiness)) / 0.5 : (30 * (happiness - 0.5)) / 0.5)
		const housingOnly = over.value - at.value - (happinessEffect(over.happiness) - happinessEffect(at.happiness))
		expect(housingOnly).toBeCloseTo(expected, 1)
		expect(expected).toBeLessThan(-10)
		expect(expected).toBeGreaterThan(-20)
	})

	it("stability sets the job-output:all source from +0.30 to -0.50", () => {
		const state = clone(base)
		const colony = state.colonies[0]!
		colony.stability.value = 100
		expect(modifiersOf(state)["job-output:all"]).toBeCloseTo(0.3, 9)
		colony.stability.value = 0
		expect(modifiersOf(state)["job-output:all"]).toBeCloseTo(-0.5, 9)
		colony.stability.value = 50
		expect(modifiersOf(state)["job-output:all"]).toBeCloseTo(0, 9)
	})

	it("high stability raises the colony's monthly research over low stability", () => {
		const net: Record<string, number> = {}
		for (const value of [0, 100]) {
			const state = clone(base)
			state.colonies[0]!.stability.value = value
			ECONOMY.month({ state })
			net[value] = state.stockpiles[0]!.net.physics
		}
		STATS.researchNet = net
		expect(net[100]!).toBeGreaterThan(net[0]!)
	})

	it("a peaceful ethic adds 5 stability", () => {
		install(true)
		const state = clone(base)
		state.governments[0]!.ethics = []
		const without = measure(state).value
		state.governments[0]!.ethics = ["peaceful"]
		const peaceful = measure(state).value
		install(false)
		STATS.peaceful = { without, peaceful }
		expect(peaceful - without).toBeCloseTo(5, 6)
	})

	it("stability stays within 0 and 100 and group happiness within 0 and 1", () => {
		const state = clone(base)
		const colony = state.colonies[0]!
		colony.groups[0]!.count = 20000
		const crowded = measure(state)
		expect(crowded.value).toBeGreaterThanOrEqual(0)
		colony.groups[0]!.count = 1
		const sparse = measure(state)
		expect(sparse.value).toBeLessThanOrEqual(100)
		for (const happiness of [...crowded.groupHappiness, ...sparse.groupHappiness]) {
			expect(happiness).toBeGreaterThanOrEqual(0)
			expect(happiness).toBeLessThanOrEqual(1)
		}
	})
})
