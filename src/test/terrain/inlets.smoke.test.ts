import { expect, it } from "vitest"
import { INLETS } from "@/model/geography/terrain/sea-level/inlets"

function lineMesh(n: number) {
	const adjOffset = new Int32Array(n + 1)
	const list: number[] = []
	for (let r = 0; r < n; r++) {
		if (r > 0) list.push(r - 1)
		if (r < n - 1) list.push(r + 1)
		adjOffset[r + 1] = list.length
	}
	return { numRegions: n, adjOffset, adjList: Int32Array.from(list) }
}

it("a pocket of sea one region from the ocean opens to it, and one further inland stays enclosed", () => {
	const sea = Array.from({ length: 1000 }, () => -0.5)
	const land = Array.from({ length: 2000 }, () => 0.3)
	const heights = [...sea, 0.1, -0.3, 0.2, 0.2, -0.4, ...land]
	const n = heights.length
	const elevation = Float32Array.from(heights)
	const elevationKm = Float32Array.from(heights)
	const isLand = Uint8Array.from(heights, (e) => (e > 0 ? 1 : 0))
	const opened = INLETS.breach({
		mesh: lineMesh(n),
		isLand,
		elevation,
		elevationKm,
	})
	expect(opened).toBe(1)
	expect(isLand[1000]).toBe(0)
	expect(elevation[1000]).toBe(0)
	expect(elevationKm[1000]).toBe(0)
	expect(isLand[1002]).toBe(1)
	expect(isLand[1003]).toBe(1)
	expect(isLand[1004]).toBe(0)
})
