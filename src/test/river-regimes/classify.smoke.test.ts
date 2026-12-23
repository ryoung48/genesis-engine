import { describe, expect, it } from "vitest"
import { RIVER_REGIME } from "@/model/geography/terrain/rivers/regime"

const MONTHS = 12

function classifyOne({
	flows,
	rainMm,
	petMm,
}: {
	flows: number[]
	rainMm: number
	petMm: number
}) {
	const flowMonthly = Float32Array.from(flows)
	const result = RIVER_REGIME.classify({
		flowMonthly,
		numRegions: 1,
		cells: [0],
		rainfallAnnual: Float32Array.of(rainMm),
		petMonthly: new Float32Array(MONTHS).fill(petMm / MONTHS),
	})
	return {
		regime: RIVER_REGIME.of(result.regime[0]),
		floodFrom: result.floodFrom[0],
		floodTo: result.floodTo[0],
		farFed: result.farFed[0] === 1,
	}
}

describe("river regimes", () => {
	it("calls an even year permanent", () => {
		const r = classifyOne({
			flows: Array(MONTHS).fill(100),
			rainMm: 900,
			petMm: 900,
		})
		expect(r.regime).toBe("permanent")
		expect(r.farFed).toBe(false)
	})

	it("calls a peak of 2.5 times the mean a flood season and finds its months", () => {
		const flows = [40, 40, 40, 40, 40, 40, 400, 500, 350, 40, 40, 40]
		const r = classifyOne({ flows, rainMm: 900, petMm: 900 })
		expect(r.regime).toBe("flood")
		expect(r.floodFrom).toBe(6)
		expect(r.floodTo).toBe(8)
	})

	it("wraps a flood season past December", () => {
		const flows = [400, 300, 20, 20, 20, 20, 20, 20, 20, 20, 20, 500]
		const r = classifyOne({ flows, rainMm: 900, petMm: 900 })
		expect(r.regime).toBe("flood")
		expect(r.floodFrom).toBe(11)
		expect(r.floodTo).toBe(1)
	})

	it("counts a month as dry under 3% of the mean", () => {
		const flows = [100, 100, 100, 100, 100, 2, 100, 100, 100, 100, 100, 100]
		expect(classifyOne({ flows, rainMm: 900, petMm: 900 }).regime).toBe(
			"seasonal",
		)
	})

	it("counts a month as dry under 0.5 m³/s whatever the mean", () => {
		const flows = [1, 1, 1, 1, 1, 0.4, 1, 1, 1, 1, 1, 1]
		expect(classifyOne({ flows, rainMm: 900, petMm: 900 }).regime).toBe(
			"seasonal",
		)
	})

	it("calls seven dry months dry most of the year", () => {
		const flows = [50, 50, 50, 50, 50, 0, 0, 0, 0, 0, 0, 0]
		expect(classifyOne({ flows, rainMm: 900, petMm: 900 }).regime).toBe("dry")
		flows[5] = 50
		expect(classifyOne({ flows, rainMm: 900, petMm: 900 }).regime).toBe(
			"seasonal",
		)
	})

	it("marks a permanent river on dry land as fed from far upstream", () => {
		const even = Array(MONTHS).fill(100)
		expect(classifyOne({ flows: even, rainMm: 300, petMm: 1000 }).farFed).toBe(
			true,
		)
		expect(classifyOne({ flows: even, rainMm: 400, petMm: 1000 }).farFed).toBe(
			false,
		)
		const seasonal = [...even]
		seasonal[3] = 0
		expect(
			classifyOne({ flows: seasonal, rainMm: 100, petMm: 1000 }).farFed,
		).toBe(false)
	})

	it("leaves cells it was not given unclassified", () => {
		const result = RIVER_REGIME.classify({
			flowMonthly: new Float32Array(2 * MONTHS).fill(100),
			numRegions: 2,
			cells: [1],
			rainfallAnnual: new Float32Array(2),
			petMonthly: new Float32Array(2 * MONTHS),
		})
		expect(result.regime[0]).toBe(0)
		expect(RIVER_REGIME.of(result.regime[1])).toBe("permanent")
	})
})
