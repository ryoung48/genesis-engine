import { describe, expect, it } from "vitest"
import { WETLANDS } from "@/model/geography/terrain/groundwater/wetlands"
import { FLOODPLAIN_RIVERS } from "@/model/geography/terrain/rivers/floodplain"
import { RIVER_REGIME } from "@/model/geography/terrain/rivers/regime"
import type { RiverVertex } from "@/model/geography/terrain/rivers/types"

const MONTHS = 12
const SEA = 6

// Regions 0 to 5 drain down a line to the sea at 6; 7 is a side stream joining at 2
const DRAIN = [1, 2, 3, 4, 5, SEA, -1, 2]
const N = DRAIN.length

function scene({
	floodplains,
	drawn,
}: {
	floodplains: number[]
	drawn: number[]
}) {
	const r_xyz = new Float32Array(3 * N)
	for (let r = 0; r < N; r++) {
		r_xyz[3 * r] = Math.cos(r * 0.1)
		r_xyz[3 * r + 1] = Math.sin(r * 0.1)
	}
	const wetlandKind = new Uint8Array(N)
	for (const r of floodplains) wetlandKind[r] = WETLANDS.code.floodplain
	const riverLand = new Uint8Array(N).fill(1)
	riverLand[SEA] = 0
	const rivers = {
		lines: [] as RiverVertex[][],
		flow: Float32Array.from({ length: N }, (_, r) => 100 + r),
		flow_monthly: new Float32Array(MONTHS * N).fill(100),
		drainTarget: Int32Array.from(DRAIN),
		drawn: Uint8Array.from({ length: N }, (_, r) =>
			drawn.includes(r) ? 1 : 0,
		),
		regime: new Uint8Array(N),
		floodFrom: new Uint8Array(N),
		floodTo: new Uint8Array(N),
		farFed: new Uint8Array(N),
	}
	FLOODPLAIN_RIVERS.draw({
		mesh: { numRegions: N, r_xyz },
		elevation: new Float32Array(N),
		riverLand,
		wetlandKind,
		rainfallAnnual: new Float32Array(N).fill(1000),
		petMonthly: new Float32Array(MONTHS * N).fill(50),
		rivers,
	})
	const paths = rivers.lines.map((line) =>
		line.map(([lon]) => Math.round((lon * Math.PI) / 180 / 0.1)),
	)
	return { rivers, paths }
}

describe("floodplain rivers", () => {
	it("follows a floodplain's river to the sea and gives it a regime", () => {
		const { rivers, paths } = scene({ floodplains: [3, 1], drawn: [] })
		expect(paths).toEqual([[1, 2, 3, 4, 5, SEA]])
		expect(Array.from(rivers.drawn)).toEqual([0, 1, 1, 1, 1, 1, 0, 0])
		expect(RIVER_REGIME.of(rivers.regime[4])).toBe("permanent")
		expect(rivers.regime[0]).toBe(0)
	})

	it("stops where it meets a river already drawn", () => {
		const { paths } = scene({ floodplains: [1], drawn: [3, 4, 5] })
		expect(paths).toEqual([[1, 2, 3]])
	})

	it("joins two floodplain branches without drawing their shared reach twice", () => {
		const { paths } = scene({ floodplains: [1, 7], drawn: [] })
		expect(paths).toEqual([
			[1, 2, 3, 4, 5, SEA],
			[7, 2],
		])
	})

	it("adds nothing where the floodplain's river is already drawn", () => {
		const { paths } = scene({ floodplains: [4], drawn: [4, 5] })
		expect(paths).toEqual([])
	})
})
