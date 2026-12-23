import { expect, it } from "vitest"
import { LAKES } from "@/model/geography/terrain/lakes"

it("sea cut off inside a basin stays brackish water at sea level and never dries to a pan", () => {
	const n = 9
	const adjOffset = new Int32Array(n + 1)
	const neighbors: number[] = []
	for (let r = 0; r < n; r++) {
		if (r > 0) neighbors.push(r - 1)
		if (r < n - 1) neighbors.push(r + 1)
		adjOffset[r + 1] = neighbors.length
	}
	const elevation = Float32Array.from([
		0.1, 0.05, 0.02, -0.1, -0.2, -0.1, 0.02, 0.05, 0.1,
	])
	const isLand = Uint8Array.from(elevation, (e) => (e > 0 ? 1 : 0))
	const lakeKind = new Uint8Array(n)
	const waterLevel = new Float32Array(n).fill(0.1)
	LAKES.computeLakes({
		mesh: {
			numRegions: n,
			adjOffset,
			adjList: Int32Array.from(neighbors),
			regionArea: new Float32Array(n).fill(1),
		},
		planetRadiusKm: 1,
		secondsPerYear: 1,
		elevation,
		rainfall: { annual: new Float32Array(n) },
		petMonthly: new Float32Array(12 * n).fill(100),
		waterLevel,
		basinId: new Int32Array(n),
		basinTerminal: Uint8Array.of(1),
		basinInflow: new Float32Array(1),
		basinEvaporation: new Float32Array(1),
		flow: new Float32Array(n),
		lakeKind,
		isLand,
	})
	for (const r of [3, 4, 5]) {
		expect(lakeKind[r]).toBe(LAKES.kindCode.brackish)
		expect(isLand[r]).toBe(0)
		expect(waterLevel[r]).toBe(0)
	}
	for (const r of [0, 1, 2, 6, 7, 8]) {
		expect(lakeKind[r]).toBe(LAKES.kindCode.none)
		expect(isLand[r]).toBe(1)
	}
})
