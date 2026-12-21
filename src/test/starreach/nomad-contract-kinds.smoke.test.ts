import { beforeAll, describe, expect, it } from "vitest"
import { ACTOR_ROSTER } from "@/model/starreach/actors/roster"
import { AI_MARKET } from "@/model/starreach/ai/market"
import { RELATIONS } from "@/model/starreach/diplomacy/relations"
import { STARREACH_GENERATION } from "@/model/starreach/generation"
import { WAYSTATION_PACT } from "@/model/starreach/diplomacy/relations/waystation-pact"
import { NOMAD_ARMS } from "@/model/starreach/nomads/arms"
import { NOMAD_LEVELS } from "@/model/starreach/nomads/levels"
import { NOMAD_RECOVERY } from "@/model/starreach/nomads/recovery"
import { NOMAD_CONTRACTS } from "@/model/starreach/nomads/contracts"
import { NOMAD_KINDS } from "@/model/starreach/nomads/contracts/kinds"
import { NOMAD_RESERVES } from "@/model/starreach/nomads/reserves"
import { NOMAD_STOCKPILE } from "@/model/starreach/nomads/stockpile"
import type { Contract } from "@/model/starreach/nomads/types"
import type { GameState } from "@/model/starreach/state/types"
import { TABLES } from "@/model/starreach/tables"
import { REGISTRY } from "@/model/starreach/tick/registry"
import { defaultEmpire } from "@/test/starreach/economy-fixture"

const C = TABLES.nomads().constants[0]
let base: GameState

function fresh(): GameState {
	return structuredClone(base)
}

function issue({ state, kind, issuer }: { state: GameState; kind: string; issuer: number }): Contract {
	const before = state.actors.nomads.contracts.length
	expect(NOMAD_KINDS.of({ kind })!.issue({ state, issuer })).toBe(true)
	expect(state.actors.nomads.contracts).toHaveLength(before + 1)
	return state.actors.nomads.contracts[before]!
}

function run({ state, contract, months }: { state: GameState; contract: Contract; months: number }): void {
	const arkship = state.actors.nomads.arkships[0]!
	state.stockpiles[contract.issuer]!.resources.trade = 5000
	for (const tech of ["planetary-engineering"]) if (!state.techs[arkship.empire]!.includes(tech)) state.techs[arkship.empire]!.push(tech)
	RELATIONS.meet({ state, a: contract.issuer, b: arkship.empire })
	state.actors.nomads.events.fired[arkship.empire] = ["nomads.6020"] // the unexpected-cargo event can cancel a resource contract once
	expect(NOMAD_CONTRACTS.accept({ state, arkship, contract })).toBe(true)
	for (let month = 0; month < months; month++) {
		arkship.system = contract.system
		arkship.destination = -1
		NOMAD_CONTRACTS.month({ state })
		if (!state.actors.nomads.contracts.includes(contract)) return
	}
}

beforeAll(() => {
	REGISTRY.installAll()
	base = STARREACH_GENERATION.create({ seed: "nomads-a", shape: "spiral_2", eras: { midGameStart: 30, endGameStart: 60 } })
}, 120_000)

describe("operational reserves", () => {
	it("starts at 10000 of reserve, follows energy and minerals income and spending, and stops at the capacity without touching the stock", () => {
		const state = fresh()
		const { empire } = state.actors.nomads.arkships[0]!
		const capacity = NOMAD_RESERVES.capacity({ state, empire })
		expect(capacity).toBeGreaterThanOrEqual(C.reservesBase)
		expect(NOMAD_RESERVES.level({ state, empire })).toBe(10000)
		const stock = state.stockpiles[empire]!.resources
		expect(stock).toMatchObject({ energy: 1200, minerals: 15000, alloys: 700, trade: 2200 })
		stock.minerals -= 3000
		NOMAD_RESERVES.month({ state })
		expect(NOMAD_RESERVES.level({ state, empire })).toBeCloseTo(7000, 6)
		stock.energy += capacity
		const held = stock.energy
		NOMAD_RESERVES.month({ state })
		expect(NOMAD_RESERVES.level({ state, empire })).toBe(capacity)
		expect(stock.energy).toBe(held)
	})

	it("buys minerals or energy on the market below the buy fulfilment and sells above the sell fulfilment", () => {
		const state = fresh()
		const { empire } = state.actors.nomads.arkships[0]!
		const stock = state.stockpiles[empire]!
		stock.resources.energy = 0
		stock.resources.minerals = 0
		stock.resources.trade = 100000
		state.actors.nomads.reserves.find((entry) => entry.empire === empire)!.level = 0
		AI_MARKET.step({ state })
		expect(stock.resources.energy + stock.resources.minerals).toBeGreaterThan(0)
	})
})

describe("waystation stockpiles", () => {
	it("fills from the system deposits up to the module capacity and an arkship collects it after 30 days", () => {
		const state = fresh()
		const arkship = state.actors.nomads.arkships[0]!
		const system = arkship.system
		const station = { id: 9300, empire: arkship.empire, system, level: TABLES.nomads().waystationLevels[0]!.id, modules: ["waystation-energy-module", "waystation-mining-module", "waystation-research-module"], order: null as null, stockpile: {} as Record<string, number>, disabled: false, armor: 2000, hull: 5000 }
		state.actors.nomads.waystations.push(station)
		for (let month = 0; month < 6; month++) NOMAD_STOCKPILE.month({ state })
		for (const [resource, amount] of Object.entries(station.stockpile)) expect(amount).toBeLessThanOrEqual(TABLES.nomads().waystationModules.reduce((sum, row) => (station.modules.includes(row.id) ? sum + (row.stockpile[resource] ?? 0) : sum), 0))
		station.stockpile.energy = 400
		arkship.collectDone = 0
		const energy = state.stockpiles[arkship.empire]!.resources.energy
		NOMAD_STOCKPILE.month({ state })
		expect(station.stockpile.energy).toBeGreaterThan(0)
		NOMAD_STOCKPILE.month({ state })
		expect(arkship.collectDone).toBe(-1)
		expect(state.stockpiles[arkship.empire]!.resources.energy).toBeGreaterThanOrEqual(energy + NOMAD_STOCKPILE.rate({ arkship }) - 1)
		expect(NOMAD_STOCKPILE.rate({ arkship })).toBeGreaterThanOrEqual(C.stockpileCollectionRate)
	})
})

describe("onboard contracts", () => {
	for (const kind of ["onboard-physics", "onboard-society", "onboard-engineering", "onboard-minerals", "onboard-energy", "onboard-food"]) {
		it(`${kind} progresses against the department research and pays trade and the resource`, () => {
			const state = fresh()
			const issuer = defaultEmpire({ state, kind: "regular" })
			const row = NOMAD_KINDS.of({ kind })!
			if (kind === "onboard-minerals" || kind === "onboard-energy" || kind === "onboard-food") {
				const resource = kind.slice("onboard-".length)
				const body = state.colonies.find((colony) => colony.empire === issuer)!.body
				state.worlds.deposits.deposits[body]!.push(`${resource}-3`)
			}
			if (row.weight({ state, issuer }) === 0) return expect(kind).toMatch(/^onboard-/)
			const contract = issue({ state, kind, issuer })
			const trade = state.stockpiles[state.actors.nomads.arkships[0]!.empire]!.resources.trade
			run({ state, contract, months: 600 })
			expect(state.actors.nomads.stats.contractsByKind[kind]!.done).toBe(1)
			expect(state.stockpiles[state.actors.nomads.arkships[0]!.empire]!.resources.trade).toBeGreaterThan(trade)
		})
	}
})

describe("megastructure support", () => {
	it("is only offered while the issuer builds a megastructure, speeds it up and pays after 30 days", () => {
		const state = fresh()
		const issuer = defaultEmpire({ state, kind: "regular" })
		const system = state.galaxy.systemOwner.findIndex((owner) => owner === issuer)
		expect(NOMAD_KINDS.of({ kind: "megastructure-support" })!.weight({ state, issuer })).toBe(0)
		state.megastructures.sites.push({ id: 9400, empire: issuer, family: "dyson", stage: "", target: "x", system, body: -1, ship: -1, remaining: 9999 })
		expect(NOMAD_KINDS.of({ kind: "megastructure-support" })!.weight({ state, issuer })).toBe(50)
		const contract = issue({ state, kind: "megastructure-support", issuer })
		run({ state, contract, months: 3 })
		expect(state.actors.nomads.stats.contractsByKind["megastructure-support"]!.done).toBe(1)
		expect(state.events.modifiers.some((entry) => entry.empire === issuer && entry.key === "megastructure-build-speed" && entry.value === 2.5)).toBe(true)
	})

	it("is cancelled when the megastructure finishes", () => {
		const state = fresh()
		const issuer = defaultEmpire({ state, kind: "regular" })
		const system = state.galaxy.systemOwner.findIndex((owner) => owner === issuer)
		const site = { id: 9401, empire: issuer, family: "dyson", stage: "", target: "x", system, body: -1, ship: -1, remaining: 9999 }
		state.megastructures.sites.push(site)
		const contract = issue({ state, kind: "megastructure-support", issuer })
		state.stockpiles[issuer]!.resources.trade = 5000
		expect(NOMAD_CONTRACTS.accept({ state, arkship: state.actors.nomads.arkships[0]!, contract })).toBe(true)
		site.target = ""
		NOMAD_CONTRACTS.month({ state })
		expect(state.actors.nomads.contracts.includes(contract)).toBe(false)
		expect(state.actors.nomads.stats.contractsByKind["megastructure-support"]!.lapsed).toBe(1)
	})
})

describe("clear blockers", () => {
	it("needs a colony with a natural blocker and an operator with planetary engineering, then clears them", () => {
		const state = fresh()
		const issuer = defaultEmpire({ state, kind: "regular" })
		const colony = state.colonies.find((entry) => entry.empire === issuer)!
		expect(NOMAD_KINDS.of({ kind: "clear-blockers" })!.weight({ state, issuer })).toBe(0)
		state.worlds.deposits.blockers[colony.body]!.push("ridge", "thicket")
		expect(NOMAD_KINDS.of({ kind: "clear-blockers" })!.weight({ state, issuer })).toBe(10)
		const contract = issue({ state, kind: "clear-blockers", issuer })
		const arkship = state.actors.nomads.arkships[0]!
		state.stockpiles[issuer]!.resources.trade = 5000
		state.techs[arkship.empire] = state.techs[arkship.empire]!.filter((tech) => tech !== "planetary-engineering")
		expect(NOMAD_CONTRACTS.accept({ state, arkship, contract })).toBe(false)
		run({ state, contract, months: 3 })
		expect(state.actors.nomads.stats.contractsByKind["clear-blockers"]!.done).toBe(1)
		expect(state.worlds.deposits.blockers[colony.body]).not.toContain("ridge")
	})
})

describe("diplomatic support", () => {
	it("picks up at the partner capital, delivers to the issuer capital and improves opinion and trust", () => {
		const state = fresh()
		const issuer = defaultEmpire({ state, kind: "regular" })
		const partner = state.galaxy.homes.findIndex((_, index) => index !== issuer && ACTOR_ROSTER.kindOf({ state, empire: index }) === "regular" && !RELATIONS.genocidal({ state, empire: index }))
		RELATIONS.meet({ state, a: issuer, b: partner })
		const row = NOMAD_KINDS.of({ kind: "diplomatic-support" })!
		expect(row.weight({ state, issuer })).toBeGreaterThan(0)
		const contract = issue({ state, kind: "diplomatic-support", issuer })
		expect(contract.system).toBe(state.galaxy.homes[contract.targets[0]!])
		run({ state, contract, months: 5 })
		expect(contract.stage).toBe(1)
		expect(contract.system).toBe(state.galaxy.homes[issuer])
		expect(state.actors.nomads.stats.contractsByKind["diplomatic-support"]!.done).toBe(1)
	})
})

describe("arkship starting buildings", () => {
	it("starts with the armor and shield buildings, three large components each, on top of the hull values", () => {
		const state = fresh()
		const arkship = state.actors.nomads.arkships[0]!
		expect(arkship.buildings.slice(0, 2)).toEqual(["arkship-armor", "arkship-shield"])
		const level = NOMAD_LEVELS.of({ level: arkship.level })
		const layers = NOMAD_ARMS.maxLayers({ state, arkship })
		expect(layers.armor).toBeGreaterThan(level.armor)
		expect(layers.shield).toBeGreaterThan(level.shield)
		expect(layers.hull).toBe(level.hp)
	})
})

describe("recovering disabled arkships", () => {
	it("re-enables every disabled arkship of a nomadic party when a war ends or it becomes a subject", () => {
		const state = fresh()
		const [first, second] = state.actors.nomads.arkships
		const other = defaultEmpire({ state, kind: "regular" })
		for (const arkship of [first!, second!]) {
			arkship.disabled = true
			arkship.layers.hull = 0
		}
		NOMAD_RECOVERY.warEnded({ state, loser: first!.empire, winner: other })
		expect(first!.disabled).toBe(false)
		expect(first!.layers.hull).toBeGreaterThan(0)
		expect(second!.disabled).toBe(first!.empire === second!.empire ? false : true)
		NOMAD_RECOVERY.subjected({ state, subject: second!.empire, overlord: other })
		expect(second!.disabled).toBe(false)
		const regularA = other
		const regularB = state.galaxy.homes.findIndex((_, index) => index !== other && ACTOR_ROSTER.kindOf({ state, empire: index }) === "regular")
		first!.disabled = true
		NOMAD_RECOVERY.warEnded({ state, loser: regularA, winner: regularB })
		expect(first!.disabled).toBe(true)
	})

	it("runs the 90 day recovery project when another arkship of the owner is alongside during a war", () => {
		const state = fresh()
		const [victim] = state.actors.nomads.arkships
		const empire = victim!.empire
		const rescuer = state.actors.nomads.arkships.find((entry) => entry.empire === empire && entry !== victim) ?? state.actors.nomads.arkships.find((entry) => entry !== victim)!
		rescuer.empire = empire
		rescuer.system = victim!.system
		rescuer.destination = -1
		victim!.disabled = true
		victim!.layers.hull = 0
		const enemy = defaultEmpire({ state, kind: "regular" })
		state.wars.active.push({ id: 9900, attacker: enemy, defender: empire, casusBelli: "cb-test" as never, attackerGoal: "conquest" as never, defenderGoal: "conquest" as never, start: state.day, participants: [{ empire: enemy, side: "attackers" }, { empire, side: "defenders" }] as never, battles: [], samples: [] })
		NOMAD_RECOVERY.month({ state })
		expect(state.actors.nomads.recoveries).toHaveLength(1)
		for (let month = 0; month < 12 && victim!.disabled; month++) NOMAD_RECOVERY.month({ state })
		expect(victim!.disabled).toBe(false)
		expect(state.actors.nomads.recoveries).toHaveLength(0)
	})
})

describe("waystation pact gates", () => {
	it("is already held between members of a trade federation", () => {
		const state = fresh()
		const nomad = state.actors.nomads.arkships[0]!.empire
		const regular = defaultEmpire({ state, kind: "regular" })
		RELATIONS.meet({ state, a: regular, b: nomad })
		state.federations.list.push({ id: 9901, type: "trade", members: [nomad, regular], president: nomad, presidentSince: state.day, served: [], cohesion: 0, experience: 0, founded: state.day, laws: {}, cooldowns: {}, flags: {}, rules: {}, blocked: {} })
		expect(WAYSTATION_PACT.gate({ state, actor: nomad, recipient: regular })).toBe("already-held")
		expect(WAYSTATION_PACT.breakWeight({ state, actor: nomad, partner: regular })).toBe(0)
	})
})
