import { describe, expect, it } from "vitest"
import { ECONOMY_TUNING } from "@/model/society/economy/economy-tuning"
import { GOODS } from "@/model/society/economy/goods"
import { TASTE } from "@/model/society/economy/goods/taste"
import { PRODUCTIVITY } from "@/model/society/economy/productivity"
import { TRADE_GOODS_TABLE } from "@/model/society/infrastructure/trade/trade-goods-table"

function key(index: number): string {
	return GOODS.all[index].key
}

function reachable(techLevel: number): Set<string> {
	const ready = new Set(
		GOODS.all
			.filter(
				(good) =>
					good.placementLabel >= 0 && good.depositTechLevel <= techLevel,
			)
			.map((good) => good.key),
	)
	let changed = true
	while (changed) {
		changed = false
		for (const good of GOODS.all) {
			if (
				ready.has(good.key) &&
				good.placementLabel >= 0 &&
				good.recipes.length === 0
			)
				continue
			if (good.minTechLevel > techLevel) continue
			const ok = good.recipes.some(
				(recipe, r) =>
					good.recipeTechLevel[r] <= techLevel &&
					Array.from(recipe).every(
						(ingredient) =>
							ready.has(key(ingredient)) &&
							GOODS.all[ingredient].minTechLevel <= techLevel,
					),
			)
			if (ok && !ready.has(good.key)) {
				ready.add(good.key)
				changed = true
			}
		}
	}
	return ready
}

describe("goods catalogue", () => {
	it("covers every placed label with a unit", () => {
		const labels = TRADE_GOODS_TABLE.tradeGoodLabels.filter(
			(label) => label !== "none",
		)
		expect(labels).toHaveLength(42)
		for (const label of labels) {
			const good = GOODS.all.find((entry) => entry.key === label)
			expect(good?.unit, label).toBeTruthy()
		}
		expect(GOODS.all.filter((good) => good.placementLabel < 0)).toHaveLength(20)
	})

	it("gives every good direct demand or a recipe that consumes it", () => {
		const consumed = new Set(
			GOODS.all.flatMap((good) =>
				good.recipes.flatMap((recipe) => Array.from(recipe, key)),
			),
		)
		const unused = GOODS.all
			.filter(
				(good) =>
					good.coverage.every((value) => value === 0) &&
					!consumed.has(good.key),
			)
			.map((good) => good.key)
		expect(unused).toEqual([])
	})

	it("keeps raw goods recipe-free and every recipe makeable at its good's TL", () => {
		for (const good of GOODS.all)
			if (good.placementLabel >= 0)
				expect(good.recipes, good.key).toHaveLength(0)
		const ready = reachable(8)
		for (const good of GOODS.all)
			expect(ready.has(good.key), good.key).toBe(true)
		const atZero = reachable(0)
		for (const good of ["tools", "weaponry", "masonry", "pottery", "leather"])
			expect(atZero.has(good), good).toBe(true)
	})

	it("gates oil to the industrial era, has no metal intermediates and makes naval supplies on the coast", () => {
		const find = (wanted: string) =>
			GOODS.all.find((good) => good.key === wanted)
		expect(find("oil_and_gas")?.minTechLevel).toBe(5)
		for (const good of GOODS.all)
			for (const recipe of good.recipes)
				expect(Array.from(recipe, key), good.key).not.toContain("oil_and_gas")
		expect(find("steel")).toBeUndefined()
		for (const good of GOODS.all)
			for (const recipe of good.recipes)
				expect(Array.from(recipe, key), good.key).not.toContain("bronze")
		expect(
			GOODS.all.filter((good) => good.coastal).map((good) => good.key),
		).toEqual(["naval_supplies"])
	})

	it("gates recipes by age and keeps EU5 cost shares", () => {
		const find = (wanted: string) => {
			const good = GOODS.all.find((entry) => entry.key === wanted)
			if (!good) throw new Error(`${wanted} missing`)
			return good
		}
		const gate = (good: string, inputs: string[]) => {
			const spec = find(good)
			const r = spec.recipes.findIndex(
				(recipe) => Array.from(recipe, key).join() === inputs.join(),
			)
			return spec.recipeTechLevel[r]
		}
		expect(gate("tools", ["stone"])).toBe(0)
		expect(gate("tools", ["copper"])).toBe(1)
		expect(gate("tools", ["copper", "tin"])).toBe(1.333)
		expect(gate("tools", ["iron"])).toBe(2)
		expect(gate("paper", ["lumber"])).toBe(5)
		expect(gate("tools", ["charcoal", "iron"])).toBe(2)
		expect(gate("tools", ["coal", "iron"])).toBe(4.5)
		expect(gate("books", ["lead", "lumber", "paper", "tools"])).toBe(4)
		const cost = (good: string, r: number) => {
			const spec = find(good)
			return (
				Array.from(spec.recipes[r]).reduce(
					(sum, ingredient, k) =>
						sum + spec.recipeInputs[r][k] * GOODS.all[ingredient].value,
					0,
				) / spec.value
			)
		}
		const shares = GOODS.all.flatMap((good) =>
			Array.from(good.recipes.keys(), (r) => cost(good.key, r)),
		)
		expect(
			shares.reduce((sum, share) => sum + share, 0) / shares.length,
		).toBeCloseTo(0.5, 6)
	})

	it("keeps the recipe graph acyclic and orders ingredients before their products", () => {
		const position = new Map(GOODS.order.map((index, at) => [index, at]))
		expect(position.size).toBe(GOODS.all.length)
		for (const good of GOODS.all)
			for (const recipe of good.recipes)
				for (const ingredient of recipe)
					expect(position.get(ingredient), good.key).toBeLessThan(
						position.get(good.index) ?? -1,
					)
		const state = new Map<number, "open" | "done">()
		const visit = (index: number) => {
			expect(state.get(index), GOODS.all[index].key).not.toBe("open")
			if (state.get(index) === "done") return
			state.set(index, "open")
			for (const recipe of GOODS.all[index].recipes)
				for (const ingredient of recipe) visit(ingredient)
			state.set(index, "done")
		}
		for (const good of GOODS.all) visit(good.index)
	})

	it("adds artillery with tech-gated gun recipes and military coverage", () => {
		const artillery = GOODS.all.find((good) => good.key === "artillery")
		if (!artillery) throw new Error("artillery missing")
		const military = GOODS.categories.indexOf("military")
		expect(artillery.coverage[military]).toBe(1.15)
		expect(artillery.value).toBeCloseTo(
			12 * ECONOMY_TUNING.ducatsPerFmgValue,
			12,
		)
		expect(artillery.carriage).toBeCloseTo(
			1.8 * ECONOMY_TUNING.ducatsPerFmgValue,
			12,
		)
		expect(artillery.recipes).toHaveLength(4)
		expect(Array.from(artillery.recipeTechLevel)).toEqual([
			3.692, 3.692, 4.167, 4.5,
		])
		for (const share of artillery.recipeEu5Share) {
			expect(share).toBeGreaterThanOrEqual(0.74)
			expect(share).toBeLessThanOrEqual(0.83)
		}
		expect(reachable(3.6).has("artillery")).toBe(false)
		expect(reachable(3.692).has("artillery")).toBe(true)
	})

	it("weights luxury taste per good and sums the four spices", () => {
		const find = (wanted: string) => {
			const good = GOODS.all.find((entry) => entry.key === wanted)
			if (!good) throw new Error(`${wanted} missing`)
			return good
		}
		const luxury = GOODS.categories.indexOf("luxury")
		const noRate = new Set(["gems", "ivory", "pearls", "silk"])
		for (const good of GOODS.all) {
			if (good.coverage[luxury] <= 0) continue
			if (noRate.has(good.key)) {
				expect(good.tasteRural, good.key).toBe(0)
				expect(good.tasteUrban, good.key).toBe(0)
			} else expect(good.tasteUrban, good.key).toBeGreaterThan(0)
		}
		expect(find("wine").tasteRural).toBeGreaterThan(0)
		expect(TASTE.rates.spices[0]).toBeCloseTo(
			0.00005 + 0.0001 + 0.00001 + 0.0002,
			12,
		)
		expect(TASTE.rates.spices[1]).toBeCloseTo(
			0.0003 + 0.0005 + 0.00015 + 0.0006,
			12,
		)
		expect(find("spices").tasteUrban).toBeCloseTo(TASTE.rates.spices[1], 12)
	})

	it("matches the productivity anchors and never decreases", () => {
		expect(PRODUCTIVITY.of(2)).toBeCloseTo(1, 6)
		expect(PRODUCTIVITY.of(3)).toBeCloseTo(1, 6)
		expect(PRODUCTIVITY.of(5)).toBeCloseTo(3190 / 570, 6)
		expect(PRODUCTIVITY.of(0)).toBeCloseTo(400 / 570, 6)
		let previous = 0
		for (let tl = 0; tl <= 8; tl += 0.05) {
			const value = PRODUCTIVITY.of(tl)
			expect(value).toBeGreaterThanOrEqual(previous - 1e-12)
			previous = value
		}
	})

	it("formats quantities with units", () => {
		const grain = GOODS.all.find((good) => good.key === "grain")
		if (!grain) throw new Error("grain missing")
		expect(GOODS.formatQuantity({ good: grain, amount: 1240 })).toBe(
			"1,240 wains of grain",
		)
	})
})
