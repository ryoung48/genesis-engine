import { afterAll, beforeAll, describe, expect, it } from "vitest"
import { AI_LEADERS } from "@/model/starreach/ai/leaders"
import { COLONY } from "@/model/starreach/colonies"
import { ECONOMY } from "@/model/starreach/economy"
import { STARREACH_GENERATION } from "@/model/starreach/generation"
import { STATE } from "@/model/starreach/state"
import { TABLES } from "@/model/starreach/tables"
import { REGISTRY } from "@/model/starreach/tick/registry"
import type { DomainRegistration } from "@/model/starreach/tick/registry/types"
import { buildBase, clone, defaultEmpire, installEconomy, pinnedEmpire, resetRegistry } from "./economy-fixture"

const UPKEEP_PER_LEVEL = TABLES.leaderClasses().constants[0].leaderUpkeepPerLevel

const HIVE_ARTISAN_DRONE_CONSUMER_GOODS = 24.2
const HIVE_START_TRADE = 0
let base: ArrayBuffer

describe("starreach balance against the Stellaris 4.6 files", () => {
	beforeAll(() => {
		base = buildBase({ seed: "econ-a", withSources: false })
	})
	afterAll(resetRegistry)

	it("country base rows follow the empire kind: regular and hive get food, only non-gestalt get consumer goods", () => {
		installEconomy({ withSources: false })
		const state = clone(base)
		const pinned = pinnedEmpire({ state })
		ECONOMY.month({ state })
		const regular = state.stockpiles[pinned]!.net
		const hive = state.stockpiles[defaultEmpire({ state, kind: "hive" })]!.net
		expect(regular.food).toBeCloseTo(20 + 8 * 6 - 52 - 4 * 9, 6)
		expect(hive.food).toBeCloseTo(16, 6)
		expect(hive["consumer-goods"]).toBeCloseTo(5.8 + HIVE_ARTISAN_DRONE_CONSUMER_GOODS, 6)
		expect(regular["consumer-goods"]).toBeCloseTo(4.85, 6)
	})

	it("per-pop trade and consumer goods follow the species' living standard, and gestalts have none", () => {
		installEconomy({ withSources: false })
		const normal = clone(base)
		const regular = pinnedEmpire({ state: normal })
		ECONOMY.month({ state: normal })
		expect(normal.stockpiles[regular]!.net.trade).toBeCloseTo(16.715, 6)
		expect(normal.stockpiles[defaultEmpire({ state: normal, kind: "hive" })]!.net.trade).toBeCloseTo(HIVE_START_TRADE, 6)
		const good = clone(base)
		pinnedEmpire({ state: good })
		const founder = good.colonies.find((colony) => colony.empire === regular)!.groups[0]!.speciesId
		const record = good.rights.find((entry) => entry.empire === regular && entry.species === founder)
		if (record) record.livingStandard = "good"
		else good.rights.push({ empire: regular, species: founder, citizenship: "full", livingStandard: "good", purge: "normal", integration: "no-integration" })
		ECONOMY.month({ state: good })
		expect(good.stockpiles[regular]!.net.trade).toBeCloseTo(19.25, 6)
		expect(good.stockpiles[regular]!.net["consumer-goods"]).toBeCloseTo(-4.9, 6)
	})

	it("tech_housing_1 and _2 add housing per city district", () => {
		installEconomy({ withSources: true })
		const state = clone(base)
		const before = COLONY.housing({ state, colony: 0 })
		const cityDistricts = state.colonies[0]!.districts.city
		state.techs[0]!.push("housing-1")
		expect(COLONY.housing({ state, colony: 0 })).toBe(before + 100 * cityDistricts)
		state.techs[0]!.push("housing-2")
		expect(COLONY.housing({ state, colony: 0 })).toBe(before + 300 * cityDistricts)
	})

	it("the AI recruits a leader only while unity net also covers one more level for every leader and the recruit", () => {
		REGISTRY.install({ domains: Object.values(REGISTRY.REGISTRATIONS).map((domain): DomainRegistration => ({ ...domain, aiSteps: [], modifierSources: [] })) })
		const created = STARREACH_GENERATION.create({ seed: "balance-ai", shape: "spiral_2" })
		created.leaders[0]!.roster = created.leaders[0]!.roster.filter((leader) => leader.class !== "commander" || leader.isRuler)
		const payers = created.leaders[0]!.roster.filter((leader) => !leader.isHeir).length
		const stock = created.stockpiles[0]!
		stock.resources.unity = 100000
		const recruited = (net: number) => {
			const state = STATE.deserialize(STATE.serialize(created))
			state.stockpiles[0]!.net.unity = net
			const before = state.leaders[0]!.roster.length
			AI_LEADERS.step({ state })
			return state.leaders[0]!.roster.length - before
		}
		expect(recruited(UPKEEP_PER_LEVEL * payers + 2 * UPKEEP_PER_LEVEL - 0.1)).toBe(0)
		expect(recruited(UPKEEP_PER_LEVEL * payers + 2 * UPKEEP_PER_LEVEL)).toBe(1)
	})
})
