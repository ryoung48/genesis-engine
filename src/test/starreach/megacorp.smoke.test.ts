import { afterAll, beforeAll, describe, expect, it } from "vitest"
import { CARAVAN_CASINO } from "@/model/starreach/actors/caravaneers/casino"
import { CARAVAN_DEALS } from "@/model/starreach/actors/caravaneers/deals"
import { CARAVAN_TOUR } from "@/model/starreach/actors/caravaneers/tour"
import { CARAVANEERS } from "@/model/starreach/actors/caravaneers"
import { ACTOR_ROSTER } from "@/model/starreach/actors/roster"
import { BRANCH_OFFICES } from "@/model/starreach/branch-offices"
import { BRANCH_OFFICE_FOOTPRINT } from "@/model/starreach/branch-offices/footprint"
import { COLONY } from "@/model/starreach/colonies"
import { COMMANDS } from "@/model/starreach/commands"
import { RELATIONS } from "@/model/starreach/diplomacy/relations"
import { PACTS } from "@/model/starreach/diplomacy/relations/pacts"
import { MODIFIERS } from "@/model/starreach/modifiers"
import { STARREACH_GENERATION } from "@/model/starreach/generation"
import { STATE } from "@/model/starreach/state"
import type { GameState } from "@/model/starreach/state/types"
import { TABLES } from "@/model/starreach/tables"
import { REGISTRY } from "@/model/starreach/tick/registry"
import { resetRegistry } from "@/test/starreach/economy-fixture"

const OFFICES = TABLES.branchOffices()
const BO = OFFICES.constants[0]
const CARAVAN = TABLES.caravaneers()
const CC = CARAVAN.constants[0]
const SYNDICATE = "criminal-heritage"
let base: ArrayBuffer

function game(): GameState {
	return STATE.deserialize(base.slice(0))
}

function megacorpOf(state: GameState): number {
	return state.governments.findIndex((government, empire) => government.authority === "corporate" && ACTOR_ROSTER.kindOf({ state, empire }) === "regular" && state.empireTypes[empire]!.origin === "default")
}

function hostOf(state: GameState, owner: number): number {
	return state.colonies.find((colony) => colony.empire !== owner && ACTOR_ROSTER.kindOf({ state, empire: colony.empire }) === "regular" && colony.capitalTier > 0)!.id
}

function setup(): { state: GameState; owner: number; host: number } {
	const state = game()
	const owner = megacorpOf(state)
	const host = hostOf(state, owner)
	state.branchOffices.offices = []
	state.stockpiles[owner]!.resources.influence = 5000
	return { state, owner, host }
}

function tie(state: GameState, owner: number, host: number): void {
	RELATIONS.add({ state, kind: "commercial", from: owner, to: state.colonies[host]!.empire })
}

function establish(state: GameState, owner: number, host: number) {
	return COMMANDS.apply({ state, command: { kind: "branch-office", empire: owner, op: { action: "establish", colony: host } } })
}

describe("megacorp", () => {
	beforeAll(() => {
		REGISTRY.installAll()
		base = STATE.serialize(STARREACH_GENERATION.create({ seed: "m31-test", shape: "spiral_2" }))
	})
	afterAll(resetRegistry)

	it("reads the defines", () => {
		expect(BO).toMatchObject({ incomeScale: 0.5, influenceCostBase: 75, influenceCostPerJump: 5, influenceCostMax: 1000, baseSlots: 0, maxSlots: 4, syndicateHighCrimeMult: 0.75, syndicateLowCrimeMult: -0.5, empireSizePerOffice: 5, aiMinWorth: 2, criminalHostCrime: 25, criminalCooldownDays: 3600 })
		expect(CC).toMatchObject({ launchDays: [9000, 14400], dealDecayDays: 4800, recentVisitDays: 540, resetDays: 3600, fleetsSpawned: 2, slotCost: 2783.92, boxCost: 6194.21 })
	})

	it("an office needs a commercial pact unless the owner is a criminal syndicate", () => {
		const { state, owner, host } = setup()
		expect(BRANCH_OFFICES.check({ state, empire: owner, colony: host })).toBe("no-tie")
		tie(state, owner, host)
		expect(BRANCH_OFFICES.check({ state, empire: owner, colony: host })).toBeNull()
		const other = setup()
		other.state.governments[other.owner]!.civics.push(SYNDICATE)
		expect(BRANCH_OFFICES.check({ state: other.state, empire: other.owner, colony: other.host })).toBeNull()
	})

	it("a regular empire cannot hold offices and a megacorp cannot hold one on its own colony", () => {
		const { state, owner, host } = setup()
		tie(state, owner, host)
		const regular = state.governments.findIndex((government, empire) => government.authority !== "corporate" && ACTOR_ROSTER.kindOf({ state, empire }) === "regular")
		expect(BRANCH_OFFICES.validate({ state, command: { kind: "branch-office", empire: regular, op: { action: "establish", colony: host } } })).toEqual({ accepted: false, reason: "not-megacorp" })
		const own = state.colonies.find((colony) => colony.empire === owner)!.id
		expect(BRANCH_OFFICES.check({ state, empire: owner, colony: own })).toBe("own-colony")
	})

	it("the influence price is 75 plus 5 per jump from the capital, capped at 1000", () => {
		const { state, owner, host } = setup()
		const jumps = BRANCH_OFFICES.jumps({ state, empire: owner, colony: host })
		const expected = Math.min(1000, 75 + 5 * jumps) * Math.max(0, 1 + (MODIFIERS.of({ state, scope: { kind: "empire", empire: owner } })["branch-office-cost"] ?? 0))
		expect(BRANCH_OFFICES.cost({ state, empire: owner, jumps })).toBeCloseTo(expected, 9)
		expect(BRANCH_OFFICES.cost({ state, empire: owner, jumps: 10000 })).toBeLessThanOrEqual(1000)
		tie(state, owner, host)
		const before = state.stockpiles[owner]!.resources.influence
		expect(establish(state, owner, host).accepted).toBe(true)
		expect(before - state.stockpiles[owner]!.resources.influence).toBeCloseTo(expected, 6)
		expect(establish(state, owner, host)).toMatchObject({ accepted: false, reason: "has-office" })
	})

	it("an office pays half of the host colony's trade into the owner's pact income", () => {
		const { state, owner, host } = setup()
		tie(state, owner, host)
		establish(state, owner, host)
		const office = state.branchOffices.offices[0]!
		BRANCH_OFFICES.month({ state })
		expect(office.value).toBeGreaterThan(0)
		const before = BRANCH_OFFICE_FOOTPRINT.income({ state, empire: owner })
		expect(before).toBe(office.value)
		PACTS.month({ state })
		expect(state.stockpiles[owner]!.pactTradeIncome).toBeGreaterThanOrEqual(office.value)
	})

	it("a criminal syndicate's illegal office scales income by -0.5 to 0.75 with host crime and adds 25 crime", () => {
		const { state, owner, host } = setup()
		state.governments[owner]!.civics.push(SYNDICATE)
		expect(establish(state, owner, host).accepted).toBe(true)
		const office = state.branchOffices.offices[0]!
		expect(office.legal).toBe(false)
		const colony = state.colonies[host]!
		const probe = (crime: number): number => {
			colony.stability.crime = crime
			return BRANCH_OFFICES.value({ state, office }) / BRANCH_OFFICES.value({ state, office: { ...office, legal: true } })
		}
		expect(probe(0)).toBeCloseTo(0.5, 6)
		expect(probe(100)).toBeCloseTo(1.75, 6)
		expect(BRANCH_OFFICE_FOOTPRINT.hostModifiers({ state, colony: host }).crime).toBe(25)
	})

	it("an office on a capital planet can be built into a building that adds jobs and costs minerals and influence", () => {
		const { state, owner, host } = setup()
		tie(state, owner, host)
		establish(state, owner, host)
		const office = state.branchOffices.offices[0]!
		state.colonies[host]!.capitalTier = 1
		state.stockpiles[owner]!.resources.minerals = 5000
		const before = { minerals: 5000, influence: state.stockpiles[owner]!.resources.influence }
		const command = { kind: "branch-office", empire: owner, op: { action: "build", office: office.id, building: "commercial-forum" } } as const
		expect(COMMANDS.apply({ state, command }).accepted).toBe(true)
		expect(state.stockpiles[owner]!.resources.minerals).toBe(before.minerals - 800)
		expect(BRANCH_OFFICE_FOOTPRINT.jobs({ state, colony: host }).trader ?? 0).toBe(0)
		for (let month = 0; month < 20; month++) BRANCH_OFFICES.month({ state })
		expect(BRANCH_OFFICE_FOOTPRINT.jobs({ state, colony: host }).trader).toBe(200)
		expect(COLONY.capacity({ state, colony: host }).trader).toBeGreaterThanOrEqual(200)
		expect(BRANCH_OFFICE_FOOTPRINT.slots({ state, colony: host })).toBe(1)
		expect(COMMANDS.apply({ state, command: { ...command, op: { action: "build", office: office.id, building: "commercial-forum" } } })).toMatchObject({ accepted: false, reason: "building-busy" })
	})

	it("each office adds 5 empire size", () => {
		const { state, owner, host } = setup()
		tie(state, owner, host)
		establish(state, owner, host)
		const mult = Math.max(0, 1 + (MODIFIERS.of({ state, scope: { kind: "empire", empire: owner } })["branch-office-empire-size"] ?? 0))
		expect(BRANCH_OFFICE_FOOTPRINT.size({ state, empire: owner })).toBeCloseTo(5 * mult, 9)
	})

	it("only two of the three caravan fleets exist and they launch at 25 and 40 years", () => {
		const state = game()
		const { caravaneers } = state.actors
		expect(caravaneers.home).toBeGreaterThanOrEqual(0)
		expect(ACTOR_ROSTER.kindOf({ state, empire: caravaneers.home })).toBe("caravaneer")
		expect(caravaneers.fleets).toHaveLength(2)
		expect(new Set(caravaneers.fleets.map((fleet) => fleet.index)).size).toBe(2)
		expect(caravaneers.fleets.map((fleet) => fleet.launchDay)).toEqual([9000, 14400])
	})

	it("a fleet launches on its day and visits its tour targets", () => {
		const state = game()
		const { caravaneers } = state.actors
		state.day = 9000
		CARAVANEERS.month({ state })
		const fleet = caravaneers.fleets[0]!
		expect(fleet.fleet).toBeGreaterThanOrEqual(0)
		expect(fleet.phase).toBe("touring")
		expect(fleet.queue.length).toBeLessThanOrEqual(CARAVAN_TOUR.tourSize({ count: CARAVAN_TOUR.eligible({ state }).length }))
		expect(fleet.queue.length).toBeGreaterThan(0)
		expect(CARAVAN_TOUR.tourSize({ count: 30 })).toBe(10)
		expect(CARAVAN_TOUR.tourSize({ count: 3 })).toBe(1)
	})

	it("a visit makes first contact and offers a deal that decays after 4800 days", () => {
		const state = game()
		const empire = megacorpOf(state)
		const fleet = state.actors.caravaneers.fleets[0]!.index
		CARAVANEERS.visit({ state, empire, fleet })
		expect(RELATIONS.hasContact({ state, a: empire, b: state.actors.caravaneers.home })).toBe(true)
		expect(state.actors.caravaneers.stats.contacts).toBe(1)
		const offer = CARAVAN_DEALS.offerOf({ state, empire, fleet })!
		expect(offer.until - state.day).toBe(4800)
		expect(CARAVANEERS.recent({ state, empire })).toBe(true)
		state.day += 4801
		CARAVAN_DEALS.expire({ state })
		expect(CARAVAN_DEALS.offerOf({ state, empire, fleet })).toBeUndefined()
	})

	it("accepting a fleet 2 deal charges its energy cost and grants its product", () => {
		const state = game()
		const empire = megacorpOf(state)
		const stock = state.stockpiles[empire]!.resources
		stock.energy = 50000
		const offer = { empire, fleet: 2 as const, deal: "fleet2deal12", cost: "only", product: "only", until: state.day + 4800, handled: false }
		stock.alloys = 1000
		state.actors.caravaneers.offers.push(offer)
		const before = stock["minor-artifacts"]
		const result = COMMANDS.apply({ state, command: { kind: "caravan", empire, op: { op: "take", fleet: 2 } } })
		expect(result.accepted).toBe(true)
		expect(stock.alloys).toBe(700)
		expect(stock["minor-artifacts"]).toBe(before + 750)
		expect(state.actors.caravaneers.offers).toHaveLength(0)
	})

	it("the casino converts energy to CaravanCoinz, charges 2783.92 per spin and 6194.21 per box, then bills energy at 1.05x growth", () => {
		const state = game()
		const empire = megacorpOf(state)
		RELATIONS.meet({ state, a: empire, b: state.actors.caravaneers.home })
		const stock = state.stockpiles[empire]!.resources
		stock.energy = 1_000_000
		expect(COMMANDS.apply({ state, command: { kind: "caravan", empire, op: { op: "coinz", package: 2 } } }).accepted).toBe(true)
		const wallet = CARAVAN_CASINO.walletOf({ state, empire })
		expect(wallet.coinz).toBe(26000)
		expect(stock.energy).toBe(1_000_000 - 8450)
		expect(COMMANDS.apply({ state, command: { kind: "caravan", empire, op: { op: "slots" } } }).accepted).toBe(true)
		expect(wallet.coinz).toBeLessThanOrEqual(26000 - 2783.92 + 3000 + 1e-6)
		wallet.coinz = 100000
		for (let box = 0; box < 6; box++) {
			wallet.boxReadyDay = 0
			expect(COMMANDS.apply({ state, command: { kind: "caravan", empire, op: { op: "lootbox" } } }).accepted).toBe(true)
		}
		expect(wallet.buying).toBe(true)
		const energy = stock.energy
		expect(COMMANDS.apply({ state, command: { kind: "caravan", empire, op: { op: "lootbox" } } }).accepted).toBe(true)
		expect(energy - stock.energy).toBeCloseTo(8450, 6)
		expect(wallet.boxCost).toBeCloseTo(8450 * 1.05, 6)
	})

	it("a lootbox never hands out the Galatron twice", () => {
		const state = game()
		const empire = megacorpOf(state)
		state.actors.caravaneers.galatronOwner = empire
		RELATIONS.meet({ state, a: empire, b: state.actors.caravaneers.home })
		const wallet = CARAVAN_CASINO.walletOf({ state, empire })
		wallet.buying = true
		wallet.boxCost = 1
		state.stockpiles[empire]!.resources.energy = 1e9
		for (let box = 0; box < 400; box++) CARAVAN_CASINO.lootbox({ state, empire })
		expect(state.relics.holdings.filter((holding) => holding.held.some((held) => held.relic === "galatron"))).toHaveLength(0)
	})
})
