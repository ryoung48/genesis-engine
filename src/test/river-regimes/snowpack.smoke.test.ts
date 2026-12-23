import { describe, expect, it } from "vitest"
import { SNOWPACK } from "@/model/geography/terrain/rivers/snowpack"

const MONTHS = 12

function timed({
	surplus,
	temperature,
}: {
	surplus: number[]
	temperature: number[]
}): number[] {
	const out = new Float64Array(MONTHS)
	SNOWPACK.timing({
		surplusMm: Float64Array.from(surplus),
		temperatureC: Float64Array.from(temperature),
		out,
	})
	return Array.from(out)
}

const sum = (values: number[]) => values.reduce((a, b) => a + b, 0)

describe("snowpack runoff timing", () => {
	it("leaves a year without frost as it is", () => {
		const surplus = [10, 20, 30, 40, 50, 60, 70, 80, 90, 100, 110, 120]
		expect(timed({ surplus, temperature: Array(MONTHS).fill(5) })).toEqual(
			surplus,
		)
	})

	it("holds frozen months' runoff until the thaw and keeps the year's total", () => {
		const surplus = Array(MONTHS).fill(30)
		const temperature = [-10, -10, -5, 2, 8, 12, 15, 14, 10, 4, -2, -8]
		const out = timed({ surplus, temperature })
		for (const m of [0, 1, 2, 10, 11]) expect(out[m]).toBe(0)
		// 2 °C melts at most 180 mm of the 150 mm pack, so April releases the whole winter
		expect(out[3]).toBeCloseTo(30 + 150, 6)
		expect(sum(out)).toBeCloseTo(sum(surplus), 6)
	})

	it("spreads the melt over the spring when the thaw is slow", () => {
		const surplus = Array(MONTHS).fill(40)
		const temperature = [-15, -15, -15, -15, -15, 1, 1, 1, -15, -15, -15, -15]
		const out = timed({ surplus, temperature })
		expect(out[5]).toBeGreaterThan(0)
		expect(out[6]).toBeGreaterThan(0)
		expect(out[7]).toBeGreaterThan(0)
		expect(sum(out)).toBeCloseTo(sum(surplus), 6)
	})

	it("keeps the timing of land that never thaws", () => {
		const surplus = [5, 0, 0, 0, 0, 10, 10, 0, 0, 0, 0, 5]
		expect(timed({ surplus, temperature: Array(MONTHS).fill(-20) })).toEqual(
			surplus,
		)
	})
})
