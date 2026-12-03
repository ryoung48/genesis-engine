import { expect, it } from "vitest"
import { POLYLINE } from "@/model/shared/polyline"

const at = (x: number, y: number) => ({ x, y, z: 0 })

it("drops points within the tolerance of the chord", () => {
	const points = [at(0, 0), at(1, 0.05), at(2, -0.04), at(3, 0.02), at(4, 0)]
	expect(POLYLINE.simplify({ points, tolerance: 0.1 })).toEqual([
		at(0, 0),
		at(4, 0),
	])
})

it("keeps real corners while dropping wiggles along each side", () => {
	const points = [at(0, 0), at(2, 0.02), at(4, 0), at(4, 4)]
	expect(POLYLINE.simplify({ points, tolerance: 0.1 })).toEqual([
		at(0, 0),
		at(4, 0),
		at(4, 4),
	])
})

it("returns short polylines unchanged", () => {
	const points = [at(0, 0), at(1, 1)]
	expect(POLYLINE.simplify({ points, tolerance: 1 })).toBe(points)
})
