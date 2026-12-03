import { expect, it } from "vitest"
import { CLIMATEV2_AIR_MASSES } from "@/model/climatev2/air-masses"
import type { AirMassBatchParams } from "@/model/climatev2/air-masses/types"

it("preserves every cell across uneven monthly worker partitions", () => {
	const grid = { w: 24, h: 12, radiusM: 6371000 }
	const n = grid.w * grid.h
	const field = (value: number) => new Float64Array(n).fill(value)
	const c0 = new Float64Array(n)
	const landFrac = new Float64Array(n)
	for (let cell = 0; cell < n; cell++) {
		c0[cell] = 10 * Math.sin(cell / 11)
		landFrac[cell] = (cell % 5) / 4
	}
	const jobs = []
	for (let index = 0; index < 13; index++)
		jobs.push({ time: index + 0.25, sun: field(100 + index * 12) })
	const params: AirMassBatchParams = {
		grid,
		jobs,
		c0,
		c1r: field(2),
		c1i: field(1),
		c2r: field(0.5),
		c2i: field(-0.3),
		landFrac,
		landKm: field(1),
		lapseEff: field(4.84),
		uM: new Float64Array(n * 12).fill(3),
		vM: new Float64Array(n * 12).fill(-2),
		faces: { e: field(0.8), n: field(0.7) },
		dryLapse: 9.8,
		iceWarmC: 0,
		iceColdC: -10,
		stableSun: 1361 / 10,
		mixedSun: 1361 / 5,
		sunDays: 2,
		darkDays: 10,
		seaDays: 1,
	}
	const expected = new Float64Array(n * params.jobs.length).fill(NaN)
	const before = params.c0.slice()
	CLIMATEV2_AIR_MASSES.kernel({
		...params,
		out: expected,
		start: 0,
		end: params.jobs.length,
	})
	const actual = CLIMATEV2_AIR_MASSES.batch(params)
	expect(actual).toHaveLength(params.jobs.length)
	for (let index = 0; index < actual.length; index++)
		expect(actual[index]).toEqual(expected.subarray(index * n, (index + 1) * n))
	expect(params.c0).toEqual(before)
})
