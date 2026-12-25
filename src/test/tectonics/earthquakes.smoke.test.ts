import { mkdirSync, writeFileSync } from "node:fs"
import { describe, expect, it } from "vitest"
import { EARTHQUAKES } from "@/model/geography/terrain/earthquakes"
import type {
	FaultSegment,
	QuakeSetting,
} from "@/model/geography/terrain/earthquakes/types"
import { HAZARDS } from "@/model/geography/terrain/hazards"
import { SEED_LABEL } from "@/model/shared/random/seed-label"
import { generateWorld } from "./world-cache"

const SEED = SEED_LABEL.resolveSeedLabel("0uhxys") as number
const NUM_POINTS = 204_000
const WINDOW_YEARS: Record<number, number> = { 7: 10, 8: 50, 9: 200 }
const MAX_MAGNITUDE: Record<QuakeSetting, number> = {
	subduction: 9.5,
	continentalCollision: 8.6,
	continentalTransform: 8,
	continentalRift: 7.6,
	oceanicTransform: 7.9,
	ridge: 6.9,
}
const PARENT_HAZARDS = {
	earthquake: 525529.41587466,
	danger: 545857.2254434228,
	volcano: 50106.534279838204,
}
const SETTINGS = Object.keys(MAX_MAGNITUDE) as QuakeSetting[]

function checksum(values: Float32Array): number {
	let sum = 0
	for (let i = 0; i < values.length; i++) sum += values[i] * ((i % 97) + 1)
	return sum
}

describe("quake history draws", () => {
	it("matches the global rates and respects the per-setting limits", () => {
		const count = 100_000
		const segments: FaultSegment[] = Array.from({ length: count }, (_, id) => ({
			id,
			setting: SETTINGS[id % SETTINGS.length],
			regions: [2 * id, 2 * id + 1],
			lengthKm: 300,
		}))
		const quakes = EARTHQUAKES.history({
			segments,
			planetRadiusKm: 63710,
			rateShare: 1,
			seed: 1,
		})
		const expected = (15 * 10 + 0.96 * 50 + 0.04 * 200) * 100
		expect(quakes.length / expected).toBeGreaterThan(0.95)
		expect(quakes.length / expected).toBeLessThan(1.05)
		expect(
			quakes.filter((q) => q.magnitude < 8).length / quakes.length,
		).toBeGreaterThan(0.6)
		for (const q of quakes) {
			expect(q.years).toBeGreaterThan(0)
			expect(q.years).toBeLessThanOrEqual(WINDOW_YEARS[Math.floor(q.magnitude)])
			expect(q.magnitude).toBeGreaterThanOrEqual(7)
			expect(q.magnitude).toBeLessThanOrEqual(MAX_MAGNITUDE[q.setting])
			expect(q.setting).not.toBe("ridge")
			if (q.magnitude >= 9) expect(q.setting).toBe("subduction")
			expect(segments[q.segment].regions).toContain(q.region)
		}
	})
})

describe("quake history on the verification world", () => {
	it("covers every seed region once, lists offshore quakes and leaves the hazards alone", () => {
		const world = generateWorld({ seed: SEED, numPoints: NUM_POINTS })
		const { seeds, base } = HAZARDS.quakeSeeds({
			boundary: world.boundary,
			oceanic: "full",
		})
		const segments = EARTHQUAKES.segments({
			mesh: world.mesh,
			boundary: world.boundary,
			seeds,
			base,
			planetRadiusKm: world.params.planetRadiusKm,
		})
		const covered = segments.flatMap((s) => s.regions)
		expect(covered.length).toBe(seeds.length)
		expect(new Set(covered)).toEqual(new Set(seeds))

		const quakes = world.seismicity.quakes
		expect(quakes.length).toBeGreaterThan(0)
		const offshore = (region: number) => world.elevation_km[region] <= 0
		expect(quakes.some((q) => offshore(q.region))).toBe(true)

		const bySetting: Record<string, { segments: number; quakes: number }> = {}
		for (const s of segments) {
			bySetting[s.setting] ??= { segments: 0, quakes: 0 }
			bySetting[s.setting].segments++
		}
		for (const q of quakes) bySetting[q.setting].quakes++
		const histogram: Record<number, number> = {}
		for (const q of quakes) {
			const bin = Math.floor(q.magnitude * 2) / 2
			histogram[bin] = (histogram[bin] ?? 0) + 1
		}
		mkdirSync("stats/earthquakes", { recursive: true })
		writeFileSync(
			"stats/earthquakes/summary.json",
			JSON.stringify(
				{
					seed: SEED,
					numPoints: NUM_POINTS,
					seedRegions: seeds.length,
					segments: segments.length,
					segmentsOffshore: segments.filter((s) => offshore(s.regions[0]))
						.length,
					quakes: quakes.length,
					quakesOffshore: quakes.filter((q) => offshore(q.region)).length,
					bySetting,
					magnitudeBins: histogram,
					largest: quakes.reduce((a, b) => (b.magnitude > a.magnitude ? b : a)),
					hazards: {
						earthquake: checksum(world.hazards.earthquake),
						danger: checksum(world.hazards.danger),
						volcano: checksum(world.hazards.volcano),
					},
				},
				null,
				2,
			),
		)

		expect(checksum(world.hazards.earthquake)).toBeCloseTo(
			PARENT_HAZARDS.earthquake,
			6,
		)
		expect(checksum(world.hazards.danger)).toBeCloseTo(PARENT_HAZARDS.danger, 6)
		expect(checksum(world.hazards.volcano)).toBeCloseTo(
			PARENT_HAZARDS.volcano,
			6,
		)

		const again = generateWorld({ seed: SEED, numPoints: NUM_POINTS })
		expect(again.seismicity.quakes).toEqual(quakes)
	}, 900_000)
})
