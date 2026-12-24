import { expect, it } from "vitest"
import { FORAGER_LIMIT } from "@/model/history/sim/forager-limit"
import { PLACEMENT } from "@/model/history/sim/nations/placement"
import type { GenesisProvinces } from "@/model/society/types"

const PROVINCE_KM2 = 10_000

// Provinces in a row, so every pocket hangs off one realm at a time.
function row({ count }: { count: number }): GenesisProvinces {
	const adjOffset = [0]
	const adjList: number[] = []
	for (let p = 0; p < count; p++) {
		if (p > 0) adjList.push(p - 1)
		if (p < count - 1) adjList.push(p + 1)
		adjOffset.push(adjList.length)
	}
	return {
		count,
		seeds: Int32Array.from({ length: count }, (_, p) => p),
		areaKm2: new Float32Array(count).fill(PROVINCE_KM2),
		desolate: new Uint8Array(count),
		adjOffset: Int32Array.from(adjOffset),
		adjList: Int32Array.from(adjList),
	} as GenesisProvinces
}

function noTitles({ count }: { count: number }) {
	return {
		count: 0,
		tier: new Uint8Array(0),
		seat: new Int32Array(0),
		holder: new Int32Array(0),
		regionOf: new Int32Array(count * 5).fill(-1),
	}
}

function place({
	farms,
	count,
	leaderLevel,
}: {
	farms: number
	count: number
	leaderLevel: number
}) {
	const { assignment, sizes } = PLACEMENT.placeCountries({
		provinces: row({ count }),
		active: new Uint8Array(count).fill(1),
		habitability: new Float32Array(count).fill(1),
		waterAccess: new Uint8Array(count),
		provinceContinent: undefined,
		migrationWave: undefined,
		r_xyz: Float32Array.from({ length: count * 3 }, (_, i) => {
			const angle = Math.floor(i / 3) * 0.001
			return [Math.cos(angle), Math.sin(angle), 0][i % 3]
		}),
		seed: 1,
		maxSpreadRad: Math.PI,
		targets: [farms],
		targetAreasKm2: [farms * PROVINCE_KM2],
		policy: {
			kind: "simulation",
			titles: noTitles({ count }),
			titleMembers: { offset: new Int32Array(1), list: new Int32Array(0) },
		},
		agrarian: Float32Array.from({ length: count }, (_, p) =>
			p < farms ? 1 : 0,
		),
		leaderLevel,
	})
	return { held: assignment.filter((n) => n >= 0).length, sizes }
}

it("ties a realm's forager land to its farm and herding land until states hold everything", () => {
	const limit = (agrarianKm2: number, leaderLevel: number) =>
		FORAGER_LIMIT.limitKm2({ agrarianKm2, leaderLevel })
	expect(limit(0, 3.15)).toBe(500_000)
	expect(limit(2_000_000, 3.15)).toBeCloseTo(3_000_000)
	expect(limit(2_000_000, 4.662)).toBeCloseTo(3_000_000)
	expect(limit(2_000_000, 5.4)).toBeGreaterThan(3_000_000)
	expect(limit(0, 6.19)).toBe(Number.POSITIVE_INFINITY)
})

it("leaves forager land no realm has room for without a state", () => {
	const early = place({ farms: 60, count: 300, leaderLevel: 3.15 })
	expect(early.held).toBe(60 + 90)
	const small = place({ farms: 5, count: 300, leaderLevel: 3.15 })
	expect(small.held).toBe(5 + 50)
	const modern = place({ farms: 5, count: 300, leaderLevel: 6.19 })
	expect(modern.held).toBe(300)
})

it("keeps a cut from leaving a realm with too much forager land", () => {
	const count = 200
	const assignment = new Int32Array(count)
	const seeds = [0]
	PLACEMENT.partitionRealms({
		provinces: row({ count }),
		titles: {
			...noTitles({ count }),
			count: 1,
			regionOf: Int32Array.from({ length: count * 5 }, (_, i) =>
				i >= count && i < count * 2 && i % count >= 120 ? 0 : -1,
			),
		},
		assignment,
		seeds,
		sizes: [count],
		budgets: [0, count],
		buckets: [
			[101, 400],
			[1, 100],
		],
		areaWeighted: true,
		maxNations: 2,
		habitability: new Float32Array(count).fill(1),
		coastal: new Uint8Array(count).fill(1),
		agrarian: Float32Array.from({ length: count }, (_, p) =>
			p === 0 || p >= 120 ? 1 : 0,
		),
		leaderLevel: 3.15,
	})
	const forager = assignment.filter((n, p) => n === 0 && p > 0 && p < 120)
	const farmed = assignment.filter((n, p) => n === 0 && (p === 0 || p >= 120))
	expect(forager.length).toBeLessThanOrEqual(Math.max(50, 1.5 * farmed.length))
})
