import { describe, expect, it } from "vitest"
import { STRAIGHTEN } from "@/model/society/infrastructure/trade/routing/search/straighten"

const world = {
	r_xyz: new Float32Array([0, 0, 0, 1, 1, 0, 2, 0, 0, 1, 0.1, 0]),
	adjOffset: new Int32Array([0, 2, 4, 6, 8]),
	adjList: new Int32Array([1, 3, 0, 2, 1, 3, 0, 2]),
	passable: () => true,
}

describe("path straightening", () => {
	it("swaps a zigzag region for the neighbour nearest the chord", () => {
		expect(
			STRAIGHTEN.path({
				...world,
				path: [0, 1, 2],
				stepCost: () => 4,
				reach: 8,
			}),
		).toEqual([0, 3, 2])
	})

	it("keeps a region when the straighter one costs more", () => {
		expect(
			STRAIGHTEN.path({
				...world,
				path: [0, 1, 2],
				stepCost: ({ to }) => (to === 3 ? 9 : 4),
				reach: 8,
			}),
		).toEqual([0, 1, 2])
	})

	it("skips impassable regions", () => {
		expect(
			STRAIGHTEN.path({
				...world,
				passable: (region) => region !== 3,
				path: [0, 1, 2],
				stepCost: () => 4,
				reach: 8,
			}),
		).toEqual([0, 1, 2])
	})

	it("drops a region whose neighbours are adjacent", () => {
		expect(
			STRAIGHTEN.path({
				r_xyz: new Float32Array([0, 0, 0, 1, 1, 0, 2, 0, 0]),
				adjOffset: new Int32Array([0, 2, 4, 6]),
				adjList: new Int32Array([1, 2, 0, 2, 0, 1]),
				passable: () => true,
				path: [0, 1, 2],
				stepCost: () => 4,
				reach: 8,
			}),
		).toEqual([0, 2])
	})
})

describe("path shortcuts", () => {
	const line = {
		r_xyz: new Float32Array([0, 0, 0, 1, 1, 0, 2, 1, 0, 3, 0, 0, 1.5, 0, 0]),
		adjOffset: new Int32Array([0, 2, 4, 6, 8, 10]),
		adjList: new Int32Array([1, 4, 0, 2, 1, 3, 2, 4, 0, 3]),
		passable: () => true,
	}

	it("replaces a bend with a straight walk of equal cost", () => {
		expect(
			STRAIGHTEN.path({
				...line,
				path: [0, 1, 2, 3],
				stepCost: () => 4,
				reach: 8,
			}),
		).toEqual([0, 4, 3])
	})

	it("keeps a bend that is cheaper than the straight walk", () => {
		expect(
			STRAIGHTEN.path({
				...line,
				path: [0, 1, 2, 3],
				stepCost: ({ to }) => (to === 4 ? 20 : 4),
				reach: 8,
			}),
		).toEqual([0, 1, 2, 3])
	})
})
