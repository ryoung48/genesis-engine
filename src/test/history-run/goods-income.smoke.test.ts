import { beforeAll, describe, expect, it } from "vitest"
import { ECONOMY } from "@/model/history/sim/engine/economy"
import type { HistoryState } from "@/model/history/sim/engine/state/types"
import { TECH_EFFECTS } from "@/model/history/sim/engine/tech-effects"
import { GOODS } from "@/model/society/economy/goods"
import { HISTORY_RUN } from "@/test/history-run"

let engine: HistoryState

beforeAll(() => {
	engine = HISTORY_RUN.createEngine({
		seed: 14963991,
		leaderLevel: 3.15,
		numPoints: 30000,
	}).engine
})

function settled(): number[] {
	return Array.from({ length: engine.P }, (_, p) => p).filter(
		(p) => engine.popRuralCurrent[p] + engine.popUrbanCurrent[p] > 0,
	)
}

function plainOutput(p: number): number {
	return (
		(engine.popRuralCurrent[p] + engine.popUrbanCurrent[p]) *
		300 *
		ECONOMY.ducatsPerGram *
		TECH_EFFECTS.productivity({ techLevel: engine.techLevelCurrent[p] })
	)
}

function price(p: number): number {
	const { goodShares, leaderLevel } = engine
	return GOODS.all.reduce(
		(sum, { index }) =>
			sum +
			(goodShares?.[p * GOODS.all.length + index] ?? 0) *
				GOODS.price({ good: index, leaderLevel }),
		0,
	)
}

describe("income from trade goods", () => {
	it("keeps the world's total output while goods set each share", () => {
		const provinces = settled()
		const total = (output: (p: number) => number) =>
			provinces.reduce((sum, p) => sum + output(p), 0)
		const earned = total((p) => ECONOMY.provinceOutput({ state: engine, p }))
		// Seeding diplomacy and wars moves up to about one person in ten thousand
		// after the shares are set; the next test checks the exact total.
		expect(earned / total(plainOutput)).toBeCloseTo(1, 3)
		const [first] = provinces
		const perPrice = (p: number) =>
			ECONOMY.provinceOutput({ state: engine, p }) / plainOutput(p) / price(p)
		for (const p of provinces)
			expect(perPrice(p) / perPrice(first)).toBeCloseTo(1, 6)
		expect(new Set(provinces.map(price)).size).toBeGreaterThan(3)
	})

	it("holds the total again after people move and prices change", () => {
		const { leaderLevel } = engine
		engine.leaderLevel = 5
		for (const p of settled().slice(0, 50)) engine.popRuralCurrent[p] *= 3
		ECONOMY.refreshGoods({ state: engine })
		const provinces = settled()
		const ratio =
			provinces.reduce(
				(sum, p) => sum + ECONOMY.provinceOutput({ state: engine, p }),
				0,
			) / provinces.reduce((sum, p) => sum + plainOutput(p), 0)
		expect(ratio).toBeCloseTo(1, 6)
		engine.leaderLevel = leaderLevel
	})
})
