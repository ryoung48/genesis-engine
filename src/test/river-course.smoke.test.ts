import { expect, it } from "vitest"
import type { RiverVertex } from "@/model/geography/terrain/rivers/types"
import { VEC3 } from "@/model/shared/math/vec3"
import type { Vec3 } from "@/model/shared/math/vec3/types"
import { RIVER_COURSE } from "@/ui/genesis/renderer/river-course"
import type { RiverCourse } from "@/ui/genesis/renderer/river-course/types"

const FLOW = { minFlow: 100, maxFlow: 10_000 }
const LARGE = 10_000
const SMALL = 100
const REGION_SPACING = 0.008

const lineOf = (flow: number, drop: number): RiverVertex[] =>
	Array.from({ length: 40 }, (_, i) => [i * 0.45, 0, flow, 1 - i * drop, 1])

const trace = (...lines: RiverVertex[][]) =>
	RIVER_COURSE.trace({ lines, ...FLOW })

const distance = (a: Vec3, b: Vec3) =>
	Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])

const length = ({ points }: RiverCourse) =>
	points.slice(1).reduce((sum, point, i) => sum + distance(points[i], point), 0)

const ends = ({ points }: RiverCourse) => [points[0], points[points.length - 1]]

const same = (a: Vec3, b: Vec3) => distance(a, b) < 1e-9

it("winds more over level ground than down a steep valley", () => {
	const [level] = trace(lineOf(SMALL, 0))
	const [steep] = trace(lineOf(SMALL, 0.025))
	const straight = (39 * 0.45 * Math.PI) / 180
	expect(length(level)).toBeGreaterThan(straight * 1.15)
	expect(length(steep)).toBeLessThan(length(level))
	for (const [, , z] of level.points)
		expect(Math.abs(z)).toBeLessThan(REGION_SPACING * 1.5)
})

it("parts around islands and closes again without a loose end", () => {
	const strands = trace(lineOf(LARGE, 0))
	expect(strands.length).toBeGreaterThan(3)
	const all = strands.flatMap(ends)
	const loose = all.filter(
		(end) => all.filter((other) => same(end, other)).length === 1,
	)
	expect(loose).toHaveLength(2)
	for (const { points } of strands)
		expect(points.flat().every(Number.isFinite)).toBe(true)
})

it("divides the river's flow between the arms", () => {
	const strands = trace(lineOf(LARGE, 0))
	for (const point of strands.flatMap(ends)) {
		const leaving = strands.filter(({ points }) => same(points[0], point))
		const arriving = strands.filter(({ points }) =>
			same(points[points.length - 1], point),
		)
		if (!leaving.length || !arriving.length) continue
		const total = (side: RiverCourse[]) =>
			side.reduce((sum, { flows }) => sum + flows[0], 0)
		expect(total(leaving)).toBeCloseTo(total(arriving), 3)
	}
})

it("keeps small rivers and steep rivers in one channel", () => {
	expect(trace(lineOf(SMALL, 0))).toHaveLength(1)
	expect(trace(lineOf(LARGE, 0.2))).toHaveLength(1)
})

it("keeps a tributary on its river and not on an island", () => {
	const main = lineOf(LARGE, 0)
	const join = main[20]
	const tributary: RiverVertex[] = [
		[join[0], 1.35, SMALL, 0.5, 1],
		[join[0], 0.9, SMALL, 0.5, 1],
		[join[0], 0.45, SMALL, 0.5, 1],
		join,
	]
	const strands = trace(main, tributary)
	const branch = strands[strands.length - 1]
	const mouth = branch.points[branch.points.length - 1]
	const lam = (join[0] * Math.PI) / 180
	expect(
		distance(mouth, VEC3.unit([Math.cos(lam), Math.sin(lam), 0])),
	).toBeLessThan(1e-9)
	expect(
		strands
			.slice(0, -1)
			.some(({ points }) => points.some((point) => same(point, mouth))),
	).toBe(true)
})

it("draws the same course every time", () => {
	expect(trace(lineOf(LARGE, 0))).toEqual(trace(lineOf(LARGE, 0)))
})
