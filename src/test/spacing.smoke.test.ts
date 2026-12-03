import { expect, it } from "vitest"
import { SPACING } from "@/model/shared/spacing"

const RADIUS_KM = 6_000
const step = (km: number) => km / RADIUS_KM

function onEquator(distancesKm: number[]): Float32Array {
	return Float32Array.from(
		distancesKm.flatMap((km) => [Math.cos(step(km)), Math.sin(step(km)), 0]),
	)
}

it("accepts candidates in priority order and skips those inside the spacing", () => {
	expect(
		Array.from(
			SPACING.select({
				xyz: onEquator([0, 50, 120, 130, 400]),
				minDistanceKm: Float64Array.of(100, 100, 100, 100, 100),
				radiusKm: RADIUS_KM,
			}),
		),
	).toEqual([1, 0, 1, 0, 1])
})

it("lets earlier candidates win regardless of position", () => {
	expect(
		Array.from(
			SPACING.select({
				xyz: onEquator([50, 0, 160]),
				minDistanceKm: Float64Array.of(100, 100, 100),
				radiusKm: RADIUS_KM,
			}),
		),
	).toEqual([1, 0, 1])
})

it("uses each candidate's own spacing", () => {
	expect(
		Array.from(
			SPACING.select({
				xyz: onEquator([0, 60, 200]),
				minDistanceKm: Float64Array.of(0, 50, 300),
				radiusKm: RADIUS_KM,
			}),
		),
	).toEqual([1, 1, 0])
})
