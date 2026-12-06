import { describe, expect, it } from "vitest"
import { TIMEZONE } from "@/model/society/timezone"
import { TIMEZONE_ASSIGNMENT } from "@/model/society/timezone/assignment"
import { TIMEZONE_PALETTE } from "@/model/society/timezone/palette"
import type { SerializedGenesisWorld } from "@/model/worker-protocol/types"
import { DEFAULT_WORLD_PARAMS } from "@/ui/genesis/generation/defaults"

interface TestRegion {
	lonDeg: number
	latDeg: number
	province: number
}

interface TestWorldParams {
	regions: TestRegion[]
	nationOf: number[]
	seeds: number[]
	borders: [number, number][]
	seed: number
	colonizer: boolean
}

function makeWorld({
	regions,
	nationOf,
	seeds,
	borders,
	seed,
	colonizer,
}: TestWorldParams): SerializedGenesisWorld {
	const rad = Math.PI / 180
	const r_xyz = new Float32Array(regions.length * 3)
	regions.forEach((region, r) => {
		const lat = region.latDeg * rad
		const lon = region.lonDeg * rad
		r_xyz[3 * r] = Math.cos(lat) * Math.cos(lon)
		r_xyz[3 * r + 1] = Math.cos(lat) * Math.sin(lon)
		r_xyz[3 * r + 2] = Math.sin(lat)
	})
	const provinceCount = nationOf.length
	const neighbours: number[][] = Array.from(
		{ length: provinceCount },
		(): number[] => [],
	)
	for (const [a, b] of borders) {
		neighbours[a].push(b)
		neighbours[b].push(a)
	}
	const adjOffset = new Int32Array(provinceCount + 1)
	neighbours.forEach((list, p) => {
		adjOffset[p + 1] = adjOffset[p] + list.length
	})
	return {
		params: { seed },
		mesh: {
			numRegions: regions.length,
			r_xyz,
			regionArea: new Float32Array(regions.length).fill(1),
		},
		provinces: {
			count: provinceCount,
			regionProvince: Int32Array.from(regions.map((region) => region.province)),
			adjOffset,
			adjList: Int32Array.from(neighbours.flat()),
		},
		nations: {
			count: seeds.length,
			assignment: Int32Array.from(nationOf),
			seeds: Int32Array.from(seeds),
			nationColonizer: colonizer
				? Int32Array.from(seeds.map((_, i) => (i === 0 ? -1 : 0)))
				: undefined,
		},
	} as unknown as SerializedGenesisWorld
}

function singleNation({
	lonDegs,
	seed,
}: {
	lonDegs: number[]
	seed: number
}): SerializedGenesisWorld {
	return makeWorld({
		regions: lonDegs.map((lonDeg, province) => ({
			lonDeg,
			latDeg: 0,
			province,
		})),
		nationOf: lonDegs.map(() => 0),
		seeds: [0],
		borders: [],
		seed,
		colonizer: false,
	})
}

function minutesOf(world: SerializedGenesisWorld): number[] {
	return Array.from(TIMEZONE_ASSIGNMENT.provinceMinutes(world) ?? [])
}

const SEEDS = Array.from({ length: 50 }, (_, i) => i + 1)

describe("timezone assignment", () => {
	it("resolves nations through the nation index, not the province index", () => {
		const world = makeWorld({
			regions: [
				{ lonDeg: 100, latDeg: 0, province: 0 },
				{ lonDeg: -60, latDeg: 0, province: 1 },
				{ lonDeg: -62, latDeg: 0, province: 2 },
			],
			nationOf: [1, 0, 0],
			seeds: [1, 0],
			borders: [],
			seed: 1,
			colonizer: false,
		})
		const [a, b, c] = minutesOf(world)
		expect(b).toBe(c)
		expect(a).not.toBe(b)
	})

	it("ignores the overlord when a nation is a colony", () => {
		const base = {
			regions: [
				{ lonDeg: 100, latDeg: 0, province: 0 },
				{ lonDeg: -60, latDeg: 0, province: 1 },
			],
			nationOf: [0, 1],
			seeds: [0, 1],
			borders: [] as [number, number][],
			seed: 1,
		}
		expect(minutesOf(makeWorld({ ...base, colonizer: true }))).toEqual(
			minutesOf(makeWorld({ ...base, colonizer: false })),
		)
	})

	it("splits wide nations by province, anchored on the capital", () => {
		let splitSeeds = 0
		for (const seed of SEEDS) {
			const world = makeWorld({
				regions: [-90, 0, 7, 90, 90].map((lonDeg, province) => ({
					lonDeg,
					latDeg: province === 4 ? 80 : 0,
					province,
				})),
				nationOf: [0, 0, 0, 0, 0],
				seeds: [1],
				borders: [],
				seed,
				colonizer: false,
			})
			const [west, capital, near, east, polar] = minutesOf(world)
			if (west === east) continue
			splitSeeds++
			expect(west).toBe(-360)
			expect(east).toBe(360)
			expect(near).toBe(capital)
			expect(polar).toBe(capital)
		}
		expect(splitSeeds).toBeGreaterThanOrEqual(35)
		expect(splitSeeds).toBeLessThan(SEEDS.length)
	})

	it("keeps narrow nations on a single zone", () => {
		for (const seed of SEEDS) {
			const minutes = minutesOf(singleNation({ lonDegs: [10, 20, 30], seed }))
			expect(new Set(minutes).size).toBe(1)
		}
	})

	it("centres nations across the antimeridian", () => {
		const minutes = minutesOf(singleNation({ lonDegs: [178, -178], seed: 1 }))
		expect(new Set(minutes).size).toBe(1)
		expect(Math.abs(minutes[0])).toBe(720)
	})

	it("gives some midpoint nations a half-hour zone and never otherwise", () => {
		const midpoint = SEEDS.map(
			(seed) => minutesOf(singleNation({ lonDegs: [76.5], seed }))[0],
		)
		expect(midpoint).toContain(330)
		for (const minutes of midpoint) expect([300, 330, 360]).toContain(minutes)
		const share = midpoint.filter((m) => m === 330).length / SEEDS.length
		expect(share).toBeGreaterThan(0.2)
		expect(share).toBeLessThan(0.6)
		for (const seed of SEEDS) {
			expect(minutesOf(singleNation({ lonDegs: [52.5], seed }))[0]).toBe(240)
		}
	})

	it("leans east of solar time against real countries", () => {
		const fixture: [number, number][] = [
			[2.5, 1],
			[-3.6, 1],
			[10.4, 1],
			[-2, 0],
			[19, 1],
			[12.6, 1],
			[-8, 0],
			[103.8, 8],
			[78.9, 5.5],
			[138, 9],
			[53.7, 3.5],
			[-64, -3],
			[8.1, 1],
			[30, 2],
			[35, 3],
			[45, 3],
			[100.9, 7],
			[108, 7],
			[37.9, 3],
			[-71, -4],
			[96, 6.5],
		]
		let modelled = 0
		let nominal = 0
		for (const [lonDeg, real] of fixture) {
			const minutes = minutesOf(singleNation({ lonDegs: [lonDeg], seed: 1 }))[0]
			modelled += Math.abs(minutes / 60 - real)
			nominal += Math.abs(Math.round(lonDeg / 15) - real)
		}
		expect(modelled).toBeLessThan(nominal)
	})

	it("aligns an ambiguous nation with its bordering majority", () => {
		const build = (borders: [number, number][]) =>
			minutesOf(
				makeWorld({
					regions: [44.55, 52.5, 52.5].map((lonDeg, province) => ({
						lonDeg,
						latDeg: 0,
						province,
					})),
					nationOf: [0, 1, 1],
					seeds: [0, 1],
					borders,
					seed: 1,
					colonizer: false,
				}),
			)[0]
		expect(build([])).toBe(180)
		expect(
			build([
				[0, 1],
				[0, 2],
			]),
		).toBe(240)
	})
})

describe("timezone availability", () => {
	const withLeadingLevel = (targetTechLevel: number): SerializedGenesisWorld =>
		({ params: { targetTechLevel } }) as unknown as SerializedGenesisWorld

	it("needs a leading tech level of 5 or above", () => {
		expect(TIMEZONE.isAvailable(null)).toBe(false)
		expect(TIMEZONE.isAvailable(withLeadingLevel(3.15))).toBe(false)
		expect(TIMEZONE.isAvailable(withLeadingLevel(4.99))).toBe(false)
		expect(TIMEZONE.isAvailable(withLeadingLevel(5))).toBe(true)
		expect(TIMEZONE.isAvailable(withLeadingLevel(7.8))).toBe(true)
	})
})

describe("timezone labels and colours", () => {
	it("follows nominal 15 degree bands over the ocean", () => {
		const ocean = (lonDeg: number) =>
			TIMEZONE.regionTimezoneLabel({
				world: makeWorld({
					regions: [{ lonDeg, latDeg: 0, province: -1 }],
					nationOf: [],
					seeds: [],
					borders: [],
					seed: 1,
					colonizer: false,
				}),
				region: 0,
			})
		expect(ocean(0)).toBe("UTC+0")
		expect(ocean(20)).toBe("UTC+1")
		expect(ocean(-50)).toBe("UTC-3")
		expect(ocean(100)).toBe("UTC+7")
	})

	it("labels half-hour land zones and stripes the whole nation", () => {
		const seed = SEEDS.find(
			(s) =>
				minutesOf(singleNation({ lonDegs: [74.3, 76.5, 78.7], seed: s }))[0] ===
				330,
		)
		expect(seed).toBeDefined()
		const world = singleNation({ lonDegs: [74.3, 76.5, 78.7], seed: seed ?? 1 })
		expect(TIMEZONE.regionTimezoneLabel({ world, region: 0 })).toBe("UTC+5:30")
		const here = TIMEZONE.regionColor({ world, region: 0 })
		const there = TIMEZONE.regionColor({ world, region: 2 })
		const hour = (minutes: number) =>
			TIMEZONE_PALETTE.color({ land: true, minutes, lonDeg: 0, latDeg: 0 })
		expect(here).not.toEqual(there)
		expect([here, there]).toEqual(
			expect.arrayContaining([hour(300), hour(360)]),
		)
	})

	it("keeps stripes wider than the default region spacing", () => {
		const spacingDeg =
			Math.sqrt((4 * Math.PI) / DEFAULT_WORLD_PARAMS.numPoints) *
			(180 / Math.PI)
		expect(1.5).toBeGreaterThanOrEqual(2 * spacingDeg)
	})

	it("caches per nations object", () => {
		const world = singleNation({ lonDegs: [10], seed: 1 })
		expect(TIMEZONE_ASSIGNMENT.provinceMinutes(world)).toBe(
			TIMEZONE_ASSIGNMENT.provinceMinutes(world),
		)
		const other = { ...world, nations: { ...world.nations } }
		expect(TIMEZONE_ASSIGNMENT.provinceMinutes(other as never)).not.toBe(
			TIMEZONE_ASSIGNMENT.provinceMinutes(world),
		)
	})
})
