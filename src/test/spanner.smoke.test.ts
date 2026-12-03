import { expect, it } from "vitest"
import { SPANNER } from "@/model/shared/spanner"

const flatPoints = [0, 0, 1, 0, 1, 1, 0, 1]
const length = ({ a, b }: { a: number; b: number }) =>
	Math.hypot(
		flatPoints[2 * a] - flatPoints[2 * b],
		flatPoints[2 * a + 1] - flatPoints[2 * b + 1],
	)
const edges: Array<[number, number]> = [
	[0, 1],
	[1, 2],
	[2, 3],
	[3, 0],
	[0, 2],
]

it("drops a diagonal when the two sides already route it within the stretch bound", () => {
	expect(
		SPANNER.greedy({ count: 4, edges, seed: [], stretch: 1.5, length }),
	).toEqual([
		[0, 1],
		[1, 2],
		[2, 3],
		[3, 0],
	])
})

it("keeps the diagonal when the stretch bound is tighter than the sides allow", () => {
	expect(
		SPANNER.greedy({ count: 4, edges, seed: [], stretch: 1.2, length }),
	).toHaveLength(5)
})

it("counts seed edges as existing paths and returns only added edges", () => {
	const edges: Array<[number, number]> = [
		[0, 1],
		[1, 2],
		[2, 3],
		[3, 0],
	]
	const length = () => 1
	expect(
		SPANNER.greedy({
			count: 4,
			edges,
			seed: [
				[0, 1],
				[1, 2],
				[2, 3],
			],
			stretch: 2,
			length,
		}),
	).toEqual([[3, 0]])
	expect(
		SPANNER.greedy({
			count: 4,
			edges,
			seed: [
				[0, 1],
				[1, 2],
				[2, 3],
			],
			stretch: 3,
			length,
		}),
	).toEqual([])
})
