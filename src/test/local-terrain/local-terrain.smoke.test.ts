import { beforeAll, describe, expect, it } from "vitest"
import { LOCAL_TERRAIN } from "@/model/geography/terrain/local-terrain"
import { LATTICE } from "@/model/geography/terrain/local-terrain/lattice"
import type { GridSpec } from "@/model/geography/terrain/local-terrain/lattice/types"
import type { LocalSurvey } from "@/model/geography/terrain/local-terrain/types"
import { WATERWAYS } from "@/model/geography/terrain/local-terrain/waterways"
import { DELTAS } from "@/model/geography/terrain/local-terrain/waterways/deltas"
import { MEANDERS } from "@/model/geography/terrain/local-terrain/waterways/meanders"
import { GENERATE_WORLD } from "@/model/pipelines/generate-world"
import type { GenesisWorld } from "@/model/pipelines/types"
import { VEC3 } from "@/model/shared/math/vec3"
import type { Vec3 } from "@/model/shared/math/vec3/types"
import { DEFAULT_WORLD_PARAMS } from "@/ui/genesis/generation/defaults"
import { DRAWN_RIVERS } from "@/ui/genesis/local-terrain/drawn-rivers"

const SIZE = 128

let world: GenesisWorld
let survey: LocalSurvey
let inland: Vec3

const square = (from: Pick<GridSpec, "face" | "i" | "j">): GridSpec => ({
	...from,
	columns: SIZE + 1,
	rows: SIZE + 1,
	stride: 1,
})

const pointOf = (region: number): Vec3 =>
	VEC3.at({ xyz: world.mesh.r_xyz, cell: region })

function landAround(region: number): number {
	const { adjOffset, adjList } = world.mesh
	let land = world.isLand[region]
	for (let i = adjOffset[region]; i < adjOffset[region + 1]; i++)
		land += world.isLand[adjList[i]]
	return land / (1 + adjOffset[region + 1] - adjOffset[region])
}

describe("local terrain", () => {
	beforeAll(() => {
		world = GENERATE_WORLD.generateGenesisWorld({
			params: {
				seed: 14963991,
				...DEFAULT_WORLD_PARAMS,
				tideLock: null,
				numPoints: 20_000,
			},
		})
		const layers = [
			world.elevation,
			world.elevation_km,
			world.isLand,
			world.rivers.flow,
			world.rivers.waterLevel,
			world.mesh.r_xyz,
		]
		const before = layers.map((layer) => layer.slice())
		survey = LOCAL_TERRAIN.survey({ world, rivers: DRAWN_RIVERS.of(world) })
		expect(layers).toEqual(before)
		const hills = Array.from(world.isLand.keys()).filter(
			(region) =>
				landAround(region) === 1 &&
				world.elevation_km[region] > 0.6 &&
				world.elevation_km[region] < 1.5,
		)
		inland = pointOf(hills[hills.length >> 1])
	}, 300_000)

	it("makes the same ground again, in any order", () => {
		const first = LOCAL_TERRAIN.open(survey)
		const grid = first.place({ center: inland, size: SIZE })
		const area = first.area(grid)
		const second = LOCAL_TERRAIN.open(structuredClone(survey))
		const { wide, close } = second.plan(grid)
		for (const id of [...wide].reverse()) second.window(id)
		for (const id of [...close].reverse()) second.window(id)
		expect(second.area(grid)).toEqual(area)
		expect(area.heights.every(Number.isFinite)).toBe(true)
	}, 300_000)

	it("shares an edge with the area beside it", () => {
		const start = LOCAL_TERRAIN.open(survey).place({
			center: inland,
			size: SIZE,
		})
		const west = LOCAL_TERRAIN.open(survey).area(start)
		const east = LOCAL_TERRAIN.open(survey).area({
			...start,
			i: start.i + SIZE,
		})
		for (let row = 0; row <= SIZE; row++)
			expect(east.heights[row * (SIZE + 1)]).toBeCloseTo(
				west.heights[row * (SIZE + 1) + SIZE],
				5,
			)
	}, 300_000)

	it("stands a cone where the globe marks a volcano, and nowhere else", () => {
		const { marks } = survey.cells
		const cone = marks.find(({ kind }) => kind === "volcano")!
		expect(marks.length).toBeLessThanOrEqual(world.landformSites!.region.length)
		const maker = LOCAL_TERRAIN.open(survey)
		const grid = maker.place({ center: cone.center, size: SIZE })
		const { heights } = maker.area(grid)
		const points = LATTICE.pointsOf({
			spec: survey.lattice,
			grid,
			jitter: null,
		})
		const meanAt = ([from, to]: [number, number]) => {
			const ring: number[] = []
			for (let at = 0; at < heights.length; at++) {
				const km =
					survey.lattice.radiusKm *
					Math.hypot(
						...cone.center.map((value, axis) => value - points[3 * at + axis]),
					)
				if (km >= from && km < to) ring.push(heights[at])
			}
			return ring.reduce((sum, height) => sum + height, 0) / ring.length
		}
		expect(meanAt([1, 2]) - meanAt([10, 12])).toBeGreaterThan(1)
		expect(meanAt([0.6, 0.9])).toBeGreaterThan(meanAt([0, 0.3]))
	}, 300_000)

	it("splits a delta into arms that each reach the sea without crossing", () => {
		const { waterways, lattice, cells } = survey
		const context = LOCAL_TERRAIN.coursesOf(survey)
		const maker = LOCAL_TERRAIN.open(survey)
		for (const { kind, center } of cells.marks)
			if (kind === "riverDelta")
				WATERWAYS.nearRuns({
					context,
					grid: maker.place({ center, size: SIZE }),
				})
		const arms = [...context.courses]
			.filter(([river, course]) => course && waterways.leaves[river] >= 0)
			.map(([river, course]) => ({ river, course: course! }))
		expect(arms.length).toBeGreaterThan(1)
		for (const { river, course } of arms) {
			expect(course.atSea).toBe(true)
			const same = waterways.leaves[river]
			for (const other of arms)
				if (other.river < river && waterways.leaves[other.river] === same)
					expect(
						DELTAS.meets({
							xyz: course.xyz,
							other: other.course,
							from: course.flows.length >> 1,
							reach: 0.3 / lattice.radiusKm,
						}),
					).toBe(false)
		}
	}, 300_000)

	it("agrees with itself where two cube faces meet", () => {
		const { lattice } = survey
		const span = lattice.tiles * LATTICE.tile
		const edge = Array.from({ length: 6 * 47 }, (_, k) => ({
			face: k % 6,
			i: span,
			j: ((k / 6) | 0) * 1024 + 1024,
		})).find(
			(place) => heightNear(LATTICE.pointAt({ spec: lattice, place })) > 0.3,
		)!
		const middle = LATTICE.pointAt({ spec: lattice, place: edge })
		const other = [0, 1, 2, 3, 4, 5].filter((face) => {
			if (face === edge.face) return false
			const { i, j } = LATTICE.placeOn({ spec: lattice, point: middle, face })
			const near = (value: number) => value > -1 && value < span + 1
			return (
				near(i) && near(j) && VEC3.dot({ a: middle, b: centerOf(face) }) > 0.5
			)
		})[0]
		const onOther = LATTICE.placeOn({
			spec: lattice,
			point: middle,
			face: other,
		})
		const aligned = (value: number) => Math.round((value - SIZE / 2) / 8) * 8
		const one = square({ ...edge, i: edge.i - SIZE / 2, j: edge.j - SIZE / 2 })
		const two = square({
			face: other,
			i: aligned(onOther.i),
			j: aligned(onOther.j),
		})
		const maker = LOCAL_TERRAIN.open(survey)
		const [a, b] = [maker.area(one), maker.area(two)]
		const points = LATTICE.pointsOf({
			spec: lattice,
			grid: one,
			jitter: null,
		})
		let gap = 0
		let compared = 0
		for (let row = 40; row < SIZE - 40; row++)
			for (let column = 40; column < SIZE - 40; column++) {
				const at = row * (SIZE + 1) + column
				const place = LATTICE.placeOn({
					spec: lattice,
					point: points.subarray(3 * at, 3 * at + 3),
					face: other,
				})
				const x = Math.round(place.i - two.i)
				const y = Math.round(place.j - two.j)
				if (x < 0 || y < 0 || x > SIZE || y > SIZE) continue
				gap += Math.abs(a.heights[at] - b.heights[y * (SIZE + 1) + x])
				compared++
			}
		expect(compared).toBeGreaterThan(500)
		// Reading the nearest point costs up to half a step of slope
		expect(gap / compared).toBeLessThan(0.05)
	}, 300_000)

	it("keeps land, sea and mean height where the globe has them", () => {
		const maker = LOCAL_TERRAIN.open(survey)
		const mean = (region: number) => {
			const { heights } = maker.area(
				maker.place({ center: pointOf(region), size: SIZE }),
			)
			return heights.reduce((sum, height) => sum + height, 0) / heights.length
		}
		const regions = Array.from(world.isLand.keys())
		const land = regions.find(
			(region) => landAround(region) === 1 && world.elevation_km[region] > 1,
		)!
		const sea = regions.find((region) => landAround(region) === 0)!
		expect(mean(sea)).toBeLessThan(0)
		expect(mean(land) / world.elevation_km[land]).toBeGreaterThan(0.6)
		expect(mean(land) / world.elevation_km[land]).toBeLessThan(1.4)
	}, 300_000)

	it("gives rivers the width of their flow", () => {
		expect(MEANDERS.widthKm(1000) * 1000).toBeCloseTo(228, 0)
		expect(MEANDERS.widthKm(0)).toBe(0)
	})
})

const centerOf = (face: number): Vec3 =>
	LATTICE.pointAt({
		spec: survey.lattice,
		place: {
			face,
			i: (survey.lattice.tiles * LATTICE.tile) / 2,
			j: (survey.lattice.tiles * LATTICE.tile) / 2,
		},
	})

function heightNear(point: Vec3): number {
	let best = 0
	let nearest = Number.POSITIVE_INFINITY
	for (let region = 0; region < world.mesh.numRegions; region++) {
		const at = pointOf(region)
		const gap = Math.hypot(at[0] - point[0], at[1] - point[1], at[2] - point[2])
		if (gap >= nearest) continue
		nearest = gap
		best = region
	}
	return world.elevation_km[best]
}
