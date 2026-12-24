import { describe, expect, it } from "vitest"
import { GOODS } from "@/model/society/economy/goods"
import { TRADE_GOODS_TABLE } from "@/model/society/infrastructure/trade/trade-goods-table"

function good(key: string): number {
	const index = GOODS.byKey(key)
	if (index < 0) throw new Error(`Unknown good ${key}`)
	return index
}

describe("trade goods list", () => {
	it("maps every drawn label to exactly one good", () => {
		TRADE_GOODS_TABLE.tradeGoodLabels.forEach((label, index) => {
			const owners = GOODS.all.filter(
				({ labels, fallbackLabels }) =>
					labels.includes(label) || fallbackLabels.includes(label),
			)
			expect(owners.length, label).toBe(label === "none" ? 0 : 1)
			const listed =
				GOODS.byLabel[index] >= 0
					? GOODS.byLabel[index]
					: GOODS.fallbackByLabel[index]
			expect(listed, label).toBe(owners[0]?.index ?? -1)
		})
	})

	it("gives every raw good a source and every made good traded materials", () => {
		for (const {
			key,
			index,
			labels,
			fallbackLabels,
			ores,
			inputs,
		} of GOODS.all) {
			const sources = labels.length + fallbackLabels.length + ores.length
			if (GOODS.made.includes(index)) {
				expect(sources, key).toBe(0)
				for (const group of inputs) expect(group.length, key).toBeGreaterThan(0)
			} else if (key !== "naval_supplies")
				expect(sources, key).toBeGreaterThan(0)
		}
	})

	it("reads the price of the leading tech level", () => {
		const price = (key: string, leaderLevel: number) =>
			GOODS.price({ good: good(key), leaderLevel })
		expect(price("coal", 3.15)).toBe(2.25)
		expect(price("coal", 5)).toBe(7)
		expect(price("copper", 3.692)).toBe(4.5)
		expect(price("copper", 4.5)).toBe(3)
		expect(price("grain", 0)).toBe(2.5)
		for (const { key, prices } of GOODS.all) {
			expect(prices[0][0], key).toBe(0)
			const levels = prices.map(([from]) => from)
			expect(levels, key).toEqual(levels.toSorted((a, b) => a - b))
		}
	})

	it("opens and closes goods by tech level", () => {
		const traded = (key: string, techLevel: number, leaderLevel: number) =>
			GOODS.traded({ good: good(key), techLevel, leaderLevel })
		expect(traded("iron", 1.9, 3.15)).toBe(false)
		expect(traded("iron", 2, 3.15)).toBe(true)
		expect(traded("ivory", 0, 6.9)).toBe(true)
		expect(traded("ivory", 7.8, 7.8)).toBe(false)
	})
})
