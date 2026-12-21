import { beforeAll, describe, expect, it } from "vitest"
import { AI_BUDGET } from "@/model/starreach/ai/budget"
import { AI_MARKET } from "@/model/starreach/ai/market"
import { RELATIONS } from "@/model/starreach/diplomacy/relations"
import { ACCEPTANCE } from "@/model/starreach/diplomacy/relations/acceptance"
import { TRUST } from "@/model/starreach/diplomacy/relations/trust"
import { INTEL } from "@/model/starreach/espionage/intel"
import { STARREACH_GENERATION } from "@/model/starreach/generation"
import { NOMAD_CONTRACTS } from "@/model/starreach/nomads/contracts"
import { NOMAD_KINDS } from "@/model/starreach/nomads/contracts/kinds"
import { NOMAD_CONTRACT_EVENTS } from "@/model/starreach/nomads/contracts/events"
import { NOMAD_CONTRACT_SHARED } from "@/model/starreach/nomads/contracts/shared"
import { WAYSTATION_PACT } from "@/model/starreach/diplomacy/relations/waystation-pact"
import { NOMAD_HARVEST } from "@/model/starreach/nomads/harvest"
import { NOMAD_ORDERS } from "@/model/starreach/nomads/orders"
import type { GameState } from "@/model/starreach/state/types"
import { TABLES } from "@/model/starreach/tables"
import { REGISTRY } from "@/model/starreach/tick/registry"
import { defaultEmpire } from "@/test/starreach/economy-fixture"

const C = TABLES.nomads().constants[0]
let base: GameState

function fresh(): GameState {
	return structuredClone(base)
}

beforeAll(() => {
	REGISTRY.installAll()
	base = STARREACH_GENERATION.create({ seed: "nomads-a", shape: "spiral_2", eras: { midGameStart: 30, endGameStart: 60 } })
}, 120_000)

describe("arkship upgrade floor", () => {
	it("reserves 5000 alloys in the starbases budget for the tier-2 upgrade (ai_budget/01_alloys_budget.txt)", () => {
		const state = fresh()
		const arkship = state.actors.nomads.arkships[0]!
		const { empire } = arkship
		expect(NOMAD_ORDERS.upgradeFloor({ state, empire })).toBe(0)
		state.techs[empire]!.push("arkship-tier-2", "waystation-1", "arkship-construction")
		expect(NOMAD_ORDERS.upgradeFloor({ state, empire })).toBe(5000)
		const stock = state.stockpiles[empire]!
		stock.resources.influence = 1000
		stock.resources.alloys = 10000
		stock.budgetStarted = false
		AI_BUDGET.month({ state, empire })
		const starbases = AI_BUDGET.available({ state, empire, category: "starbases", resource: "alloys" })
		const waystations = AI_BUDGET.available({ state, empire, category: "megastructures_waystations", resource: "alloys" })
		expect(starbases).toBeGreaterThanOrEqual(5000)
		expect(waystations).toBeLessThan(starbases)
		expect(AI_BUDGET.affords({ state, empire, category: "megastructures_waystations", cost: { alloys: waystations + 1 } })).toBe(false)
	})

	it("buys the missing alloys on the market with trade", () => {
		const state = fresh()
		const { empire } = state.actors.nomads.arkships[0]!
		state.techs[empire]!.push("arkship-tier-2")
		const stock = state.stockpiles[empire]!
		stock.resources.alloys = 0
		stock.resources.trade = 100000
		AI_MARKET.step({ state })
		expect(stock.resources.alloys).toBeGreaterThan(0)
	})
})

describe("harvest contract rules", () => {
	it("issues from the nomads.3001 event: a flagged owned system and a resource it holds", () => {
		const state = fresh()
		const issuer = defaultEmpire({ state, kind: "regular" })
		const nomad = state.actors.nomads.arkships[0]!.empire
		RELATIONS.meet({ state, a: issuer, b: nomad })
		const { nomads } = state.actors
		let tries = 0
		while (!nomads.contracts.some((entry) => entry.kind === "harvest") && tries < 1200) {
			tries += 1
			state.day += 30
			nomads.issueAt[issuer] = state.day
			nomads.contracts = nomads.contracts.filter((entry) => entry.kind === "harvest")
			NOMAD_CONTRACTS.month({ state })
		}
		const contract = nomads.contracts.find((entry) => entry.kind === "harvest")
		expect(contract).toBeDefined()
		expect(contract!.issuer).toBe(issuer)
		expect(state.galaxy.systemOwner[contract!.system]).toBe(issuer)
		expect(contract!.carrier).toBe(-1)
		expect(contract!.expires - state.day).toBeLessThanOrEqual(C.contractTimeBase)
		expect(nomads.flags.some((flag) => flag.system === contract!.system)).toBe(true)
		nomads.issueAt[issuer] = state.day
		NOMAD_CONTRACTS.month({ state })
		expect(nomads.contracts.filter((entry) => entry.issuer === issuer && entry.kind === "harvest")).toHaveLength(1)
	})

	it("accepts one contract per arkship and records the flagged deposits", () => {
		const state = fresh()
		const issuer = defaultEmpire({ state, kind: "regular" })
		const arkship = state.actors.nomads.arkships[0]!
		const system = state.galaxy.systemOwner.findIndex((owner) => owner === issuer)
		const contract = { id: 9001, kind: "harvest" as const, progress: 0, issuer, carrier: -1, resource: "minerals", system, expires: state.day + C.contractTimeBase, started: -1, targets: [] as number[], stage: 0, body: -1, sites: [] as { system: number; project: number }[] }
		state.actors.nomads.contracts.push(contract)
		state.stockpiles[issuer]!.resources.trade = 5000
		expect(NOMAD_CONTRACTS.accept({ state, arkship, contract })).toBe(true)
		expect(contract.carrier).toBe(arkship.id)
		expect(contract.started).toBe(state.day)
		expect(state.stockpiles[issuer]!.resources.trade).toBe(4000)
		const other = { ...contract, id: 9002, carrier: -1 }
		state.actors.nomads.contracts.push(other)
		expect(NOMAD_CONTRACTS.accept({ state, arkship, contract: other })).toBe(false)
	})

	it("uses the source pickup and abandon constants", () => {
		expect(C.pickupContractChance).toBe(0.033)
		expect([C.abandonContractMinYears, C.abandonContractMaxYears, C.abandonContractChance]).toEqual([20, 30, 0.00028])
	})
})

describe("waystation pact", () => {
	it("needs a nomad, an embassy and trust or a good opinion, then adds intel and monthly trust", () => {
		const state = fresh()
		const regular = defaultEmpire({ state, kind: "regular" })
		const nomad = state.actors.nomads.arkships[0]!.empire
		RELATIONS.meet({ state, a: regular, b: nomad })
		const other = regular === 0 ? 1 : 0
		RELATIONS.meet({ state, a: regular, b: other })
		expect(ACCEPTANCE.evaluate({ state, action: "waystation", actor: regular, recipient: other }).reason).toBe("not-nomadic")
		expect(ACCEPTANCE.evaluate({ state, action: "waystation", actor: nomad, recipient: regular }).reason).toBe("no-embassy")
		RELATIONS.add({ state, kind: "embassy", from: nomad, to: regular })
		expect(ACCEPTANCE.evaluate({ state, action: "waystation", actor: nomad, recipient: regular }).reason).toBe("opinion-too-low")
		TRUST.add({ state, holder: regular, target: nomad, amount: 30 })
		TRUST.add({ state, holder: nomad, target: regular, amount: 30 })
		const verdict = ACCEPTANCE.evaluate({ state, action: "waystation", actor: nomad, recipient: regular })
		expect(verdict.score).toBeGreaterThan(-35)
		RELATIONS.add({ state, kind: "waystation", from: nomad, to: regular })
		const before = TRUST.of({ state, holder: nomad, target: regular })
		TRUST.month({ state })
		const rates = TABLES.diplomacy().constants[0]
		expect(TRUST.of({ state, holder: nomad, target: regular }) - before).toBeCloseTo(Math.min(C.monthlyTrustWaystationPact + rates.monthlyTrustEmbassy, rates.maxTrustMin - before), 10)
		expect(INTEL.floorOf({ state, holder: nomad, target: regular })).toBeGreaterThanOrEqual(C.intelFromWaystationPact)
	})
})

describe("contract kinds", () => {
	function setup(state: GameState, kind: "deep-scan" | "build-waystation") {
		const issuer = defaultEmpire({ state, kind: "regular" })
		const arkship = state.actors.nomads.arkships[0]!
		const system = state.galaxy.systemOwner.findIndex((owner, index) => owner === issuer && NOMAD_HARVEST.targets({ state, system: index }).length > 0)
		const contract = { id: 9100, kind, progress: 0, issuer, carrier: -1, resource: "physics", system, expires: state.day + C.contractTimeBase, started: -1, targets: [] as number[], stage: 0, body: -1, sites: [] as { system: number; project: number }[] }
		state.actors.nomads.contracts.push(contract)
		state.stockpiles[issuer]!.resources.trade = 5000
		return { issuer, arkship, system, contract }
	}

	it("runs a deep scan for 90 days per planet and pays trade and physics", () => {
		const state = fresh()
		const { arkship, system, contract } = setup(state, "deep-scan")
		expect(NOMAD_CONTRACTS.accept({ state, arkship, contract })).toBe(false)
		arkship.level = TABLES.nomads().arkshipLevels.find((row) => row.kind === "science" && row.rank === 1)!.id
		state.techs[arkship.empire]!.push("arkship-tier-2")
		expect(NOMAD_CONTRACTS.accept({ state, arkship, contract })).toBe(true)
		expect(contract.targets.length).toBeGreaterThan(0)
		arkship.system = system
		const physics = state.stockpiles[arkship.empire]!.resources.physics
		for (let month = 0; month < 3 * contract.targets.length + 1; month++) NOMAD_CONTRACTS.month({ state })
		expect(state.actors.nomads.stats.contractsByKind["deep-scan"]!.done).toBe(1)
		expect(state.actors.nomads.scanned).toEqual(expect.arrayContaining(contract.targets))
		expect(state.stockpiles[arkship.empire]!.resources.physics).toBeGreaterThanOrEqual(physics + 350)
	})

	it("completes a build waystation contract once the carrier owns a waystation in the target system", () => {
		const state = fresh()
		const { issuer, arkship, system, contract } = setup(state, "build-waystation")
		RELATIONS.meet({ state, a: issuer, b: arkship.empire })
		state.techs[arkship.empire]!.push("waystation-1")
		expect(NOMAD_CONTRACTS.accept({ state, arkship, contract })).toBe(false)
		RELATIONS.add({ state, kind: "waystation", from: arkship.empire, to: issuer })
		expect(NOMAD_CONTRACTS.accept({ state, arkship, contract })).toBe(true)
		state.actors.nomads.waystations.push({ id: 9200, empire: arkship.empire, system, level: TABLES.nomads().waystationLevels[0]!.id, modules: [], order: null, stockpile: {}, disabled: false, armor: 2000, hull: 5000 })
		NOMAD_CONTRACTS.month({ state })
		expect(state.actors.nomads.stats.contractsByKind["build-waystation"]!.done).toBe(1)
	})
})

describe("waystation pact weights", () => {
	it("never proposes to rivals or without an embassy and breaks on rivalry or a lost embassy", () => {
		const state = fresh()
		const regular = defaultEmpire({ state, kind: "regular" })
		const nomad = state.actors.nomads.arkships[0]!.empire
		RELATIONS.meet({ state, a: regular, b: nomad })
		expect(WAYSTATION_PACT.proposeWeight({ state, actor: nomad, recipient: regular })).toBe(0)
		RELATIONS.add({ state, kind: "embassy", from: nomad, to: regular })
		expect(WAYSTATION_PACT.proposeWeight({ state, actor: nomad, recipient: regular })).toBeGreaterThan(0)
		expect(WAYSTATION_PACT.breakWeight({ state, actor: nomad, partner: regular })).toBe(0)
		RELATIONS.add({ state, kind: "rival", from: nomad, to: regular })
		expect(WAYSTATION_PACT.proposeWeight({ state, actor: nomad, recipient: regular })).toBe(0)
		expect(WAYSTATION_PACT.breakWeight({ state, actor: nomad, partner: regular })).toBe(100)
	})
})

describe("nomads.6000 contract events", () => {
	function running() {
		const state = fresh()
		const issuer = defaultEmpire({ state, kind: "regular" })
		const arkship = state.actors.nomads.arkships[0]!
		const contract = { id: 9300, kind: "harvest" as const, progress: 0, issuer, carrier: arkship.id, resource: "minerals", system: arkship.system, expires: state.day + 360, started: state.day, targets: [] as number[], stage: 0, body: -1, sites: [] as { system: number; project: number }[] }
		state.actors.nomads.contracts.push(contract)
		RELATIONS.meet({ state, a: issuer, b: arkship.empire })
		return { state, issuer, arkship, contract }
	}

	it("fires on about 1 monthly roll in 10 (weights 2 / 18) times the 70% common pool, once per event per empire", () => {
		const { state, arkship, contract } = running()
		let fired = 0
		for (let month = 0; month < 3000; month++) {
			state.actors.nomads.events.recent = {}
			state.actors.nomads.events.fired = {}
			NOMAD_CONTRACT_EVENTS.monthly({ state, contract, arkship, cancel: NOMAD_CONTRACTS.cancel })
			if (state.actors.nomads.events.fired[arkship.empire] !== undefined) fired += 1
		}
		expect(fired / 3000).toBeGreaterThan(0.03)
		expect(fired / 3000).toBeLessThan(0.1)
	})

	it("pays only trade at the penalized bonus after downtime was granted, then clears the flag", () => {
		const { state, arkship, contract } = running()
		const stock = state.stockpiles[arkship.empire]!.resources
		state.actors.nomads.events.downtime[arkship.empire] = true
		const trade = stock.trade
		const minerals = stock.minerals
		const expected = 1000 * NOMAD_CONTRACT_SHARED.bonus({ state, empire: arkship.empire }) * 0.75
		NOMAD_CONTRACT_SHARED.pay({ state, contract, trade: 1000, resource: "minerals", amount: 500, size: "small" })
		expect(stock.trade - trade).toBeCloseTo(expected)
		expect(stock.minerals).toBe(minerals)
		expect(state.actors.nomads.events.downtime[arkship.empire]).toBe(false)
	})
})

describe("espionage and join-war kinds", () => {
	it("registers the four espionage kinds and join-war, and drops a join-war offer once the issuer has no war", () => {
		const state = fresh()
		const issuer = defaultEmpire({ state, kind: "regular" })
		const arkship = state.actors.nomads.arkships[0]!
		for (const kind of ["espionage-support", "espionage-support-2", "espionage-support-3", "espionage-support-4", "join-war"] as const) expect(NOMAD_KINDS.of({ kind })).toBeDefined()
		const contract = { id: 9400, kind: "join-war" as const, progress: 0, issuer, carrier: -1, resource: "alloys", system: arkship.system, expires: state.day + 360, started: -1, targets: [] as number[], stage: 0, body: -1, sites: [] as { system: number; project: number }[] }
		expect(NOMAD_KINDS.of({ kind: "join-war" })!.issuerAborted({ state, contract })).toBe(true)
		expect(NOMAD_KINDS.of({ kind: "espionage-support" })!.weight({ state, issuer })).toBe(0)
	})
})
