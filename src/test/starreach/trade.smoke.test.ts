import { mkdirSync, writeFileSync } from "node:fs"
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest"
import { COMBAT } from "@/model/starreach/combat"
import { COMMANDS } from "@/model/starreach/commands"
import { ECONOMY } from "@/model/starreach/economy"
import type { ShipKind } from "@/model/starreach/fleets/ships/types"
import { MODIFIERS } from "@/model/starreach/modifiers"
import type { ModifierSource } from "@/model/starreach/modifiers/types"
import type { GameState } from "@/model/starreach/state/types"
import { TRADE } from "@/model/starreach/trade"
import { buildBase, clone, pinnedEmpire, resetRegistry } from "./economy-fixture"
import { quietGame, spawnShips, unlockHulls } from "./fleets-fixture"

const STATS: Record<string, unknown> = {}
const EMPIRE = 0
const RIVAL = 1
const TRADE_POLICY_TRADITION = "mercantile-adaptive-economic-policies"

let base: ArrayBuffer

function net({ option }: { option: string }) {
	const state = clone(base)
	const empire = pinnedEmpire({ state })
	state.policies = state.species.map(() => ({ held: {}, changed: {}, flags: [] as string[] }))
	state.traditions = state.species.map(() => ({ trees: [] as string[], taken: [] as string[], perks: [] as string[], marks: [TRADE_POLICY_TRADITION], dlc: [] as string[] }))
	const result = COMMANDS.apply({ state, command: { kind: "set-policy", empire, group: "trade-policy", option } })
	ECONOMY.month({ state })
	const stock = state.stockpiles[empire]!
	return { result, produced: stock.tradeProduced, net: stock.net }
}

function arena(sources: ModifierSource[] = []): { state: GameState; home: number; owned: number; neutral: number; enemy: number } {
	const state = quietGame({ seed: "trade-logistics", sources })
	unlockHulls({ state, empire: EMPIRE })
	state.fleets.fleets = []
	const home = state.galaxy.homes[EMPIRE]!
	const free = Array.from(state.galaxy.systemOwner)
		.map((owner, system) => ({ owner, system }))
		.filter((entry) => entry.owner === -1)
		.map((entry) => entry.system)
	const [owned, neutral, enemy] = free as [number, number, number]
	state.galaxy.systemOwner[owned] = EMPIRE
	state.galaxy.systemOwner[enemy] = RIVAL
	COMBAT.setHostile({ state, a: EMPIRE, b: RIVAL, hostile: true })
	return { state, home, owned, neutral, enemy }
}

function pays({ state, system, kind }: { state: GameState; system: number; kind: ShipKind }): number {
	state.fleets.fleets = []
	spawnShips({ state, empire: EMPIRE, system, kind, count: 1 })
	return TRADE.logisticUpkeep({ state, empire: EMPIRE })
}

describe("starreach trade", () => {
	beforeAll(() => {
		base = buildBase({ seed: "econ-a", withSources: false })
	})

	afterEach(() => {
		resetRegistry()
	})

	afterAll(() => {
		mkdirSync("stats/starreach", { recursive: true })
		writeFileSync("stats/starreach/trade.json", JSON.stringify(STATS, null, 2))
	})

	it("the starting capital produces 33.43 trade and each policy splits it by its fixed rates", () => {
		const baseline = clone(base)
		const empire = pinnedEmpire({ state: baseline })
		ECONOMY.month({ state: baseline })
		const stock = baseline.stockpiles[empire]!
		expect(stock.tradeProduced).toBeCloseTo(33.43, 6)
		expect(stock.net.trade).toBeCloseTo(16.715, 6)
		expect(stock.net.energy).toBeCloseTo(47.715, 6)
		const benefits = net({ option: "trade-policy-consumer-goods" })
		expect(benefits.result.accepted).toBe(true)
		expect(benefits.net.trade).toBeCloseTo(16.715, 6)
		expect(benefits.net.energy).toBeCloseTo(31, 6)
		expect(benefits.net["consumer-goods"]).toBeCloseTo(4.85 + 0.25 * 33.43, 6)
		const unity = net({ option: "trade-policy-unity" })
		expect(unity.net.trade).toBeCloseTo(16.715, 6)
		expect(unity.net.unity).toBeCloseTo(29.4 + 0.125 * 33.43, 6)
		expect(unity.net.energy).toBeCloseTo(31, 6)
		STATS.policies = {
			wealth: stock.net,
			"consumer-benefits": benefits.net,
			unity: unity.net,
			produced: stock.tradeProduced,
		}
	})

	it("logistic upkeep scales with hull and location: docked 0, friendly 0.5, neutral 1, hostile 2", () => {
		const { state, home, owned, neutral, enemy } = arena()
		const table: Record<string, number[]> = {}
		for (const kind of ["corvette", "battleship"] as const) {
			const hull = kind === "corvette" ? 1 : 8
			const row = [home, owned, neutral, enemy].map((system) => pays({ state, system, kind }))
			expect(row).toEqual([0, 0.5 * hull, hull, 2 * hull])
			table[kind] = row
		}
		for (const kind of ["survey", "construction", "colony"] as const) {
			for (const system of [home, owned, neutral, enemy]) expect(pays({ state, system, kind })).toBe(0)
		}
		STATS.logistic = { order: ["docked", "friendly", "neutral", "hostile"], ...table }
	})

	it("the logistic-upkeep modifier scales the bill", () => {
		const { state, neutral } = arena()
		expect(pays({ state, system: neutral, kind: "corvette" })).toBe(1)
		MODIFIERS.setSources([{ label: "test", source: () => ({ "logistic-upkeep": 0.5 }) }])
		expect(TRADE.logisticUpkeep({ state, empire: EMPIRE })).toBe(1.5)
	})

	it("an empty stockpile clamps to 0, sets the deficit and cuts worker output and raises empire size", () => {
		const { state, neutral } = arena([({ scope }) => (scope.kind === "empire" && scope.empire === EMPIRE ? { "trade-output": -1 } : {})])
		for (let ship = 0; ship < 2; ship++) spawnShips({ state, empire: EMPIRE, system: neutral, kind: "battleship", count: 1 })
		const stock = state.stockpiles[EMPIRE]!
		stock.resources.trade = 0
		const before = MODIFIERS.of({ state, scope: { kind: "empire", empire: EMPIRE } })
		TRADE.registration.monthlySteps[0]!({ state })
		ECONOMY.month({ state })
		expect(stock.logisticUpkeep.trade).toBe(16)
		expect(stock.net.trade).toBeLessThan(0)
		expect(stock.resources.trade).toBe(0)
		expect(stock.deficits.trade).toBe(true)
		const after = MODIFIERS.of({ state, scope: { kind: "empire", empire: EMPIRE } })
		expect((after["job-output:worker"] ?? 0) - (before["job-output:worker"] ?? 0)).toBeCloseTo(-0.25, 9)
		expect((after["empire-size"] ?? 0) - (before["empire-size"] ?? 0)).toBeCloseTo(1, 9)
		STATS.deficit = { logistic: stock.logisticUpkeep.trade, net: stock.net.trade }
	})

	it("the trade stockpile is capped", () => {
		const state = clone(base)
		const empire = pinnedEmpire({ state })
		state.stockpiles[empire]!.resources.trade = TRADE.TRADE_CAP - 0.1
		ECONOMY.month({ state })
		expect(state.stockpiles[empire]!.resources.trade).toBe(TRADE.TRADE_CAP)
	})
})
