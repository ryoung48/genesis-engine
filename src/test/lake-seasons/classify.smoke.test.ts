import { describe, expect, it } from "vitest"
import { LAKES } from "@/model/geography/terrain/lakes"
import { LAKE_SEASON } from "@/model/geography/terrain/lakes/season"

const PLANET_RADIUS_KM = 6371
const SECONDS_PER_YEAR = 365.25 * 86400
const CELL_KM2 = 2500
const MONTHS = 12

interface Setup {
	inflowM3s: number[]
	terminal: boolean
	petMm?: number[]
	kind?: number
}

function run({ inflowM3s, terminal, petMm, kind }: Setup) {
	const N = 2
	const lake = 0
	const shore = 1
	const area = CELL_KM2 / (PLANET_RADIUS_KM * PLANET_RADIUS_KM)
	const flowMonthly = new Float32Array(MONTHS * N)
	const petMonthly = new Float32Array(MONTHS * N)
	let mean = 0
	for (let m = 0; m < MONTHS; m++) {
		flowMonthly[m * N + (terminal ? lake : shore)] = inflowM3s[m]
		petMonthly[m * N + lake] = petMm?.[m] ?? 0
		mean += inflowM3s[m] / MONTHS
	}
	const flow = new Float32Array(N)
	flow[terminal ? lake : shore] = mean
	const lakeKind = new Uint8Array(N)
	lakeKind[lake] = kind ?? LAKES.kindCode.fresh
	const out = LAKE_SEASON.empty(N)
	LAKE_SEASON.classify({
		mesh: {
			numRegions: N,
			adjOffset: new Int32Array([0, 1, 2]),
			adjList: new Int32Array([shore, lake]),
			regionArea: new Float32Array([area, area]),
		},
		planetRadiusKm: PLANET_RADIUS_KM,
		secondsPerYear: SECONDS_PER_YEAR,
		elevation: new Float32Array([0.1, 0.2]),
		rainfallMonthly: new Float32Array(MONTHS * N),
		petMonthly,
		flow,
		flowMonthly,
		basinId: new Int32Array([0, 0]),
		basinTerminal: new Uint8Array([terminal ? 1 : 0]),
		lakeKind,
		regulation: 0,
		out,
	})
	return {
		season: LAKE_SEASON.of(out.lakeSeason[lake]),
		shoreSeason: out.lakeSeason[shore],
		high: out.lakeHigh[lake],
		low: out.lakeLow[lake],
		swingM: out.lakeSwingM[lake],
	}
}

describe("lake seasons", () => {
	it("keeps a lake on an even river permanent", () => {
		const result = run({ inflowM3s: Array(MONTHS).fill(1000), terminal: false })
		expect(result.season).toBe("permanent")
		expect(result.swingM).toBeLessThan(0.01)
		expect(result.shoreSeason).toBe(0)
	})

	it("marks a lake fed by a short flood season as seasonal, high after the flood", () => {
		const inflowM3s = Array(MONTHS).fill(50)
		inflowM3s[6] = 12000
		inflowM3s[7] = 12000
		const result = run({ inflowM3s, terminal: false })
		expect(result.season).toBe("seasonal")
		expect([6, 7]).toContain(result.high)
		expect(result.low).not.toBe(result.high)
	})

	it("dries out a lake with no outlet whose dry season outlasts its water", () => {
		const inflowM3s = Array(MONTHS).fill(0)
		inflowM3s[0] = 2000
		inflowM3s[1] = 2000
		const result = run({
			inflowM3s,
			terminal: true,
			kind: LAKES.kindCode.salt,
			petMm: Array(MONTHS).fill(100),
		})
		expect(result.season).toBe("drying")
		expect(result.high).toBe(1)
		expect(result.swingM).toBeGreaterThan(2)
	})

	it("leaves pans unlabelled", () => {
		const result = run({
			inflowM3s: Array(MONTHS).fill(10),
			terminal: true,
			kind: LAKES.kindCode.pan,
		})
		expect(result.season).toBeNull()
	})
})
