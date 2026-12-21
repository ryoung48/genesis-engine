import { afterAll, beforeAll, describe, expect, it } from "vitest"
import { AI_MARKET } from "@/model/starreach/ai/market"
import { COMMANDS } from "@/model/starreach/commands"
import { MARKET } from "@/model/starreach/market"
import type { MarketDirection, MarketResource } from "@/model/starreach/market/types"
import { MODIFIERS } from "@/model/starreach/modifiers"
import type { ModifierQuery } from "@/model/starreach/modifiers/types"
import { STATE } from "@/model/starreach/state"
import { TABLES } from "@/model/starreach/tables"
import type { GameState } from "@/model/starreach/state/types"
import { TICK } from "@/model/starreach/tick"
import { REGISTRY } from "@/model/starreach/tick/registry"
import { resetRegistry } from "./economy-fixture"
import { quietGame } from "./fleets-fixture"

const EMPIRE = 0
const RIVAL = 1
const FOUNDING_DAY = MARKET.MARKET_FOUNDING_YEARS * TICK.DAYS_PER_YEAR
const FEE = 0.3

let base: ArrayBuffer
let feeDiscount = 0

function discountSource({ scope }: ModifierQuery) {
	return scope.kind === "empire" && scope.empire === EMPIRE && feeDiscount !== 0 ? { "trade-fee": feeDiscount } : {}
}

function fresh(): GameState {
	feeDiscount = 0
	const state = STATE.deserialize(base.slice(0))
	MODIFIERS.invalidate()
	return state
}

function trade({ state, resource, amount, direction, empire = EMPIRE }: { state: GameState; resource: MarketResource; amount: number; direction: MarketDirection; empire?: number }) {
	return COMMANDS.apply({ state, command: { kind: "market-trade", empire, resource, amount, direction } })
}

function open({ state }: { state: GameState }): void {
	state.day = FOUNDING_DAY
}

function marketMonth({ state }: { state: GameState }): void {
	for (const step of REGISTRY.REGISTRATIONS.market.monthlySteps) step({ state })
}

function listStrategic({ state }: { state: GameState }): void {
	state.stockpiles[RIVAL]!.net["nebular-gas"] = 1
	marketMonth({ state })
}

describe("starreach market", () => {
	beforeAll(() => {
		const seeded = quietGame({ seed: "market", sources: [discountSource] })
		base = STATE.serialize(seeded)
	}, 120000)

	afterAll(() => {
		resetRegistry()
	})

	it("starts with flat prices, a ledger per empire and no strategic listings", () => {
		const state = fresh()
		expect(state.market.ledgers.length).toBe(state.stockpiles.length)
		expect(state.market.internal.length).toBe(state.stockpiles.length)
		expect(Object.values(state.market.galactic).every((value) => value === 0)).toBe(true)
		expect(state.market.listed).toEqual([])
		expect(MARKET.venue({ state, empire: EMPIRE })).toBe("internal")
	})

	it("buying 100 energy at base price costs 130 trade with the 30 % fee, and selling 100 earns 70", () => {
		const state = fresh()
		const stock = state.stockpiles[EMPIRE]!
		stock.resources.trade = 1000
		stock.resources.energy = 500
		expect(MARKET.fee({ state, empire: EMPIRE })).toBeCloseTo(FEE, 10)
		expect(MARKET.quote({ state, empire: EMPIRE, resource: "energy", amount: 100, direction: "buy" }).total).toBeCloseTo(130, 6)
		expect(trade({ state, resource: "energy", amount: 100, direction: "buy" }).accepted).toBe(true)
		expect(stock.resources.trade).toBeCloseTo(870, 6)
		expect(stock.resources.energy).toBeCloseTo(600, 6)
		const fresher = fresh()
		fresher.stockpiles[EMPIRE]!.resources.energy = 500
		fresher.stockpiles[EMPIRE]!.resources.trade = 0
		expect(trade({ state: fresher, resource: "energy", amount: 100, direction: "sell" }).accepted).toBe(true)
		expect(fresher.stockpiles[EMPIRE]!.resources.trade).toBeCloseTo(70, 6)
		expect(fresher.market.ledgers[EMPIRE]!.earned).toBeCloseTo(70, 6)
		expect(fresher.market.ledgers[EMPIRE]!.sold.energy).toBe(100)
	})

	it("only the internal market exists before the founding year, and it trades the five basic resources", () => {
		const state = fresh()
		state.stockpiles[EMPIRE]!.resources.trade = 1e6
		for (const resource of ["energy", "minerals", "food", "alloys", "consumer-goods"] as const) {
			expect(trade({ state, resource, amount: 10, direction: "buy" }).accepted).toBe(true)
		}
		expect(trade({ state, resource: "nebular-gas", amount: 10, direction: "buy" })).toEqual({ accepted: false, reason: "resource-unlisted" })
		expect(Object.values(state.market.galactic).every((value) => value === 0)).toBe(true)
		expect(state.market.internal[EMPIRE]!.energy).toBeGreaterThan(0)
		expect(state.market.internal[RIVAL]!.energy).toBe(0)
	})

	it("the galactic market opens in year 20 with shared prices, and strategic resources list once an empire produces them", () => {
		const state = fresh()
		open({ state })
		state.stockpiles[EMPIRE]!.resources.trade = 1e6
		expect(MARKET.venue({ state, empire: EMPIRE })).toBe("galactic")
		expect(trade({ state, resource: "nebular-gas", amount: 10, direction: "buy" })).toEqual({ accepted: false, reason: "resource-unlisted" })
		listStrategic({ state })
		expect(state.market.listed).toContain("nebular-gas")
		const before = MARKET.prices({ state, empire: RIVAL }).energy
		expect(trade({ state, resource: "energy", amount: 5000, direction: "buy" }).accepted).toBe(true)
		expect(MARKET.prices({ state, empire: RIVAL }).energy).toBeGreaterThan(before)
		expect(state.market.internal.every((fluctuations) => fluctuations.energy === 0)).toBe(true)
		const gas = MARKET.quote({ state, empire: EMPIRE, resource: "nebular-gas", amount: 100, direction: "buy" })
		expect(gas.gross).toBeGreaterThan(100 * 10)
		expect(gas.gross).toBeLessThan(100 * 10 * 1.1)
	})

	it("empires with a barred civic stay on the internal market after the founding", () => {
		const state = fresh()
		open({ state })
		state.governments[EMPIRE]!.civics = ["fanatic-purifiers"]
		expect(MARKET.venue({ state, empire: EMPIRE })).toBe("internal")
		expect(MARKET.venue({ state, empire: RIVAL })).toBe("galactic")
	})

	it("sustained buying raises the price to 5x base and sustained selling floors it at 0.2x", () => {
		const state = fresh()
		open({ state })
		const stock = state.stockpiles[EMPIRE]!
		const cap = MARKET.limit({ resource: "energy" })
		let best = 0
		for (let round = 0; round < 40; round++) {
			stock.resources.trade = 1e9
			trade({ state, resource: "energy", amount: cap, direction: "buy" })
			best = Math.max(best, state.market.galactic.energy!)
		}
		expect(best).toBe(400)
		expect(MARKET.prices({ state, empire: EMPIRE }).energy).toBeCloseTo(5, 10)
		for (let round = 0; round < 80; round++) {
			stock.resources.energy = 1e9
			trade({ state, resource: "energy", amount: cap, direction: "sell" })
		}
		expect(state.market.galactic.energy).toBe(-80)
		expect(MARKET.prices({ state, empire: EMPIRE }).energy).toBeCloseTo(0.2, 10)
	})

	it("prices relax toward base: +400 in 60 months, -80 in 60 months, three times slower on the internal market", () => {
		const state = fresh()
		open({ state })
		state.market.galactic.energy = 400
		state.market.galactic.food = -80
		state.market.internal[EMPIRE]!.energy = 400
		marketMonth({ state })
		expect(state.market.galactic.energy).toBeCloseTo(400 - 400 / 60, 6)
		expect(state.market.galactic.food).toBeCloseTo(-80 + 80 / 60, 6)
		expect(state.market.internal[EMPIRE]!.energy).toBeCloseTo(400 - 400 / 180, 6)
		for (let month = 0; month < 59; month++) marketMonth({ state })
		expect(state.market.galactic.energy).toBe(0)
		expect(state.market.galactic.food).toBe(0)
		expect(state.market.internal[EMPIRE]!.energy).toBeGreaterThan(0)
	})

	it("the internal market moves prices twice as fast as the galactic one", () => {
		const state = fresh()
		const internal = MARKET.quote({ state, empire: EMPIRE, resource: "minerals", amount: 1000, direction: "buy" })
		open({ state })
		const galactic = MARKET.quote({ state, empire: EMPIRE, resource: "minerals", amount: 1000, direction: "buy" })
		expect(internal.fluctuationAfter).toBeCloseTo(2 * galactic.fluctuationAfter, 8)
	})

	it("trade-fee modifiers lower the fee, never below 5 %", () => {
		const state = fresh()
		feeDiscount = -0.1
		MODIFIERS.invalidate()
		expect(MARKET.fee({ state, empire: EMPIRE })).toBeCloseTo(0.2, 10)
		feeDiscount = -5
		MODIFIERS.invalidate()
		expect(MARKET.fee({ state, empire: EMPIRE })).toBeCloseTo(0.05, 10)
		feeDiscount = 0
		MODIFIERS.invalidate()
	})

	it("rejects bad trades with a reason and changes nothing", () => {
		const state = fresh()
		const stock = state.stockpiles[EMPIRE]!
		stock.resources.trade = 10
		stock.resources.energy = 5
		const hash = STATE.hash(state)
		const reject = (resource: MarketResource, amount: number, direction: MarketDirection, empire = EMPIRE) => trade({ state, resource, amount, direction, empire })
		expect(reject("energy", 100, "buy")).toEqual({ accepted: false, reason: "trade-short" })
		expect(reject("energy", 100, "sell")).toEqual({ accepted: false, reason: "stock-short" })
		expect(reject("energy", 0, "buy")).toEqual({ accepted: false, reason: "invalid-amount" })
		expect(reject("energy", Number.NaN, "buy")).toEqual({ accepted: false, reason: "invalid-amount" })
		expect(reject("energy", MARKET.limit({ resource: "energy" }) + 1, "buy")).toEqual({ accepted: false, reason: "over-trade-limit" })
		expect(reject("energy", 1, "buy", 99)).toEqual({ accepted: false, reason: "invalid-empire" })
		expect(reject("trade" as MarketResource, 1, "buy")).toEqual({ accepted: false, reason: "unknown-resource" })
		const logged = state.log.filter((entry) => entry.kind === "market-trade")
		expect(logged.length).toBe(7)
		expect(logged.every((entry) => !entry.accepted)).toBe(true)
		state.log = []
		expect(STATE.hash(state)).toBe(hash)
	})

	it("selling into a full trade stockpile clamps at the cap", () => {
		const state = fresh()
		const stock = state.stockpiles[EMPIRE]!
		stock.resources.trade = 49990
		stock.resources.energy = 10000
		trade({ state, resource: "energy", amount: 5000, direction: "sell" })
		expect(stock.resources.trade).toBe(50000)
	})

	it("the AI sells a surplus above 24 months of income at most the files' max stockpile share, and keeps a smaller one", () => {
		const state = fresh()
		open({ state })
		const stock = state.stockpiles[EMPIRE]!
		stock.net = { ...stock.net, energy: 100, food: 100, minerals: 0 }
		stock.resources.energy = 10000
		stock.resources.food = 2000
		stock.resources.trade = 0
		AI_MARKET.step({ state })
		const sold = state.market.ledgers[EMPIRE]!.sold
		expect(sold.energy).toBeGreaterThan(0)
		const most = 10000 * TABLES.market().constants[0].aiMarketSellMaxStockpileShare
		expect(sold.energy).toBeLessThanOrEqual(most)
		expect(sold.energy).toBeCloseTo(most, 6)
		expect(sold.food).toBeUndefined()
		expect(stock.resources.trade).toBeGreaterThan(0)
	})

	it("the AI sells a hoard that fills 90% of the storage cap even when its net is not positive, but not a smaller one", () => {
		const state = fresh()
		open({ state })
		const stock = state.stockpiles[EMPIRE]!
		stock.net = { ...stock.net, energy: -5, food: -5, minerals: 0 }
		stock.resources.energy = 0.95 * 25000
		stock.resources.food = 0.5 * 15000
		stock.resources.trade = 0
		AI_MARKET.step({ state })
		const sold = state.market.ledgers[EMPIRE]!.sold
		expect(sold.energy).toBeGreaterThan(0)
		expect(sold.food).toBeUndefined()
	})

	it("the AI buys a resource whose stockpile covers under six months of a deficit, up to twelve months, with the trade it holds", () => {
		const state = fresh()
		open({ state })
		const stock = state.stockpiles[EMPIRE]!
		stock.net = { ...stock.net, food: -50 }
		stock.resources.food = 100
		stock.resources.trade = 100000
		AI_MARKET.step({ state })
		expect(state.market.ledgers[EMPIRE]!.bought.food).toBeCloseTo(12 * 50 - 100, 6)
		const poor = fresh()
		open({ state: poor })
		poor.stockpiles[EMPIRE]!.net = { ...poor.stockpiles[EMPIRE]!.net, food: -50 }
		poor.stockpiles[EMPIRE]!.resources.food = 100
		poor.stockpiles[EMPIRE]!.resources.trade = 100
		AI_MARKET.step({ state: poor })
		const spent = poor.market.ledgers[EMPIRE]!.spent
		expect(spent).toBeGreaterThan(0)
		expect(spent).toBeLessThanOrEqual(100)
	})

	it("the same trades from the same state give the same hash", () => {
		const run = () => {
			const state = fresh()
			state.stockpiles[EMPIRE]!.resources.trade = 5000
			trade({ state, resource: "alloys", amount: 500, direction: "buy" })
			marketMonth({ state })
			return STATE.hash(state)
		}
		expect(run()).toBe(run())
	})

})
