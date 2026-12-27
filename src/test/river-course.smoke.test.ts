import { expect, it } from "vitest"
import type { RiverVertex } from "@/model/geography/terrain/rivers/types"
import { VEC3 } from "@/model/shared/math/vec3"
import type { Vec3 } from "@/model/shared/math/vec3/types"
import { RIVER_COURSE } from "@/ui/genesis/renderer/river-course"
import type { RiverCourse } from "@/ui/genesis/renderer/river-course/types"

const FLOW = { minFlow: 100, maxFlow: 10_000 }
const REGION_SPACING = 0.008

const along = (drop: number): RiverVertex[] =>
	Array.from({ length: 40 }, (_, i) => [i * 0.45, 0, 10_000, 1 - i * drop, 1])

const length = ({ points }: RiverCourse) =>
	points
		.slice(1)
		.reduce(
			(sum, point, i) =>
				sum + VEC3.greatCircleKm({ a: point, b: points[i], radiusKm: 1 }),
			0,
		)

const gap = (point: Vec3, course: RiverCourse) =>
	Math.min(
		...course.points.map((other) =>
			VEC3.greatCircleKm({ a: point, b: other, radiusKm: 1 }),
		),
	)

const river = (courses: RiverCourse[]) =>
	courses.reduce((a, b) => (b.flows[0] > a.flows[0] ? b : a))

it("winds more over level ground than down a steep valley", () => {
	const level = river(RIVER_COURSE.trace({ lines: [along(0)], ...FLOW }))
	const steep = river(RIVER_COURSE.trace({ lines: [along(0.025)], ...FLOW }))
	const straight = (39 * 0.45 * Math.PI) / 180
	expect(length(level)).toBeGreaterThan(straight * 1.15)
	expect(length(steep)).toBeLessThan(length(level))
	for (const [, , z] of level.points)
		expect(Math.abs(z)).toBeLessThan(REGION_SPACING * 1.5)
})

it("splits side channels off that rejoin the river", () => {
	const courses = RIVER_COURSE.trace({ lines: [along(0)], ...FLOW })
	const main = river(courses)
	const sides = courses.filter((course) => course !== main)
	expect(sides.length).toBeGreaterThan(0)
	for (const side of sides) {
		expect(gap(side.points[0], main)).toBeLessThan(1e-6)
		expect(gap(side.points[side.points.length - 1], main)).toBeLessThan(1e-6)
		expect(
			Math.max(...side.points.map((point) => gap(point, main))),
		).toBeGreaterThan(0.0005)
	}
})

it("keeps small rivers and steep rivers in one channel", () => {
	const small = along(0).map(
		([lon, lat, , elevation, regime]): RiverVertex => [
			lon,
			lat,
			100,
			elevation,
			regime,
		],
	)
	expect(RIVER_COURSE.trace({ lines: [small], ...FLOW })).toHaveLength(1)
	expect(RIVER_COURSE.trace({ lines: [along(0.2)], ...FLOW })).toHaveLength(1)
})

it("keeps a tributary joined to its river", () => {
	const main = along(0)
	const join = main[20]
	const tributary: RiverVertex[] = [
		[join[0], 1.35, 100, 0.5, 1],
		[join[0], 0.9, 100, 0.5, 1],
		[join[0], 0.45, 100, 0.5, 1],
		join,
	]
	const courses = RIVER_COURSE.trace({ lines: [main, tributary], ...FLOW })
	const branch = courses[courses.length - 1]
	expect(
		gap(branch.points[branch.points.length - 1], river(courses)),
	).toBeLessThan(1e-6)
})

it("draws the same course every time", () => {
	const trace = () => RIVER_COURSE.trace({ lines: [along(0)], ...FLOW })
	expect(trace()).toEqual(trace())
})
