import { expect, it } from "vitest"
import type { RiverVertex } from "@/model/geography/terrain/rivers/types"
import type { Vec3 } from "@/model/shared/math/vec3/types"
import { RIVER_COURSE } from "@/ui/genesis/renderer/river-course"
import type { RiverStrand } from "@/ui/genesis/renderer/river-course/types"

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

const length = ({ points }: RiverStrand) =>
	points.slice(1).reduce((sum, point, i) => sum + distance(points[i], point), 0)

const ends = ({ points }: RiverStrand) => [points[0], points[points.length - 1]]

const same = (a: Vec3, b: Vec3) => distance(a, b) < 1e-9

const widest = ({ halfWidths }: RiverStrand) => 2 * Math.max(...halfWidths)

it("winds more over level ground than down a steep valley", () => {
	const [level] = trace(lineOf(SMALL, 0))
	const [steep] = trace(lineOf(SMALL, 0.025))
	const straight = (39 * 0.45 * Math.PI) / 180
	expect(length(level)).toBeGreaterThan(straight * 1.1)
	expect(length(steep)).toBeLessThan(length(level))
})

it("keeps a large river's bends near its own regions", () => {
	for (const { points } of trace(lineOf(LARGE, 0)))
		for (const [, , z] of points)
			expect(Math.abs(z)).toBeLessThan(REGION_SPACING * 2)
})

it("draws larger rivers wider, with sand beyond the water", () => {
	const [small] = trace(lineOf(SMALL, 0))
	const strands = trace(lineOf(LARGE, 0))
	expect(Math.max(...strands.map(widest))).toBeGreaterThan(3 * widest(small))
	for (const strand of strands)
		strand.halfWidths.forEach((half, i) => {
			expect(half).toBeGreaterThan(0)
			expect(strand.sandLeft[i]).toBeGreaterThanOrEqual(half)
			expect(strand.sandRight[i]).toBeGreaterThanOrEqual(half)
		})
})

it("parts around islands and closes again without a gap", () => {
	const strands = trace(lineOf(LARGE, 0))
	expect(strands.length).toBeGreaterThan(3)
	const loose = strands.flatMap((strand) =>
		ends(strand).filter(
			(end) =>
				!strands.some(
					(other) =>
						other !== strand &&
						other.points.some(
							(point, i) => distance(point, end) < other.halfWidths[i],
						),
				),
		),
	)
	expect(loose).toHaveLength(2)
	for (const { points } of strands)
		expect(points.flat().every(Number.isFinite)).toBe(true)
})

it("keeps small rivers and steep rivers in one channel", () => {
	expect(trace(lineOf(SMALL, 0))).toHaveLength(1)
	expect(trace(lineOf(LARGE, 0.2))).toHaveLength(1)
})

it("ends a tributary in the water of its river", () => {
	const main = lineOf(LARGE, 0)
	const join = main[20]
	const tributary: RiverVertex[] = [
		[join[0], 1.35, SMALL, 0.5, 1],
		[join[0], 0.9, SMALL, 0.5, 1],
		[join[0], 0.45, SMALL, 0.5, 1],
		join,
	]
	const river = trace(main)
	const [branch] = trace(main, tributary)
	expect(widest(branch)).toBeLessThan(0.001)
	const mouth = branch.points[branch.points.length - 1]
	expect(
		river.some(({ points }) => points.some((point) => same(point, mouth))),
	).toBe(true)
})

it("runs pieces that meet end to end as one river", () => {
	const line = lineOf(SMALL, 0)
	expect(trace(line.slice(0, 21), line.slice(20))).toEqual(trace(line))
})

it("draws the same course every time", () => {
	expect(trace(lineOf(LARGE, 0))).toEqual(trace(lineOf(LARGE, 0)))
})
