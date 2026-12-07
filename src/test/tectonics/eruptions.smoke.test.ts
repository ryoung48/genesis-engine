import { describe, expect, it } from "vitest"
import { ERUPTIONS } from "@/model/geography/terrain/eruptions"
import type { VolcanoVent } from "@/model/geography/terrain/eruptions/types"
import { SEED_LABEL } from "@/model/shared/random/seed-label"
import { generateWorld } from "./world-cache"

const SEED = SEED_LABEL.resolveSeedLabel("0uhxys") as number
const NUM_POINTS = 204_000
const WINDOW_YEARS: Record<number, number> = {
	4: 10,
	5: 100,
	6: 500,
	7: 2000,
	8: 20000,
}

describe("eruption history draws", () => {
	it("matches the global rates and keeps eruption sizes on eligible volcanoes", () => {
		const count = 100_000
		const vents: VolcanoVent[] = Array.from({ length: count }, (_, id) => ({
			id,
			region: id,
			setting: id % 2 === 0 ? "arc" : "hotspot",
			supervolcano: id % 1000 === 0,
		}))
		const eruptions = ERUPTIONS.history({
			vents,
			planetRadiusKm: 63710,
			seed: 1,
		})
		const expected =
			(0.544 * 10 +
				0.0731 * 100 +
				0.0139 * 500 +
				3.56e-4 * 2000 +
				5.9e-5 * 20000) *
			100
		expect(eruptions.length / expected).toBeGreaterThan(0.9)
		expect(eruptions.length / expected).toBeLessThan(1.1)
		for (const [i, e] of eruptions.entries()) {
			expect(e.years).toBeGreaterThan(0)
			expect(e.years).toBeLessThanOrEqual(WINDOW_YEARS[e.vei])
			if (i > 0) expect(e.years).toBeGreaterThanOrEqual(eruptions[i - 1].years)
			if (e.vei === 8) expect(e.supervolcano).toBe(true)
			if (e.vei >= 5 && e.vei <= 7) expect(e.setting).not.toBe("hotspot")
		}
	})
})

describe("eruption history on the verification world", () => {
	it("lists eruptions only from active sites and repeats", () => {
		const world = generateWorld({ seed: SEED, numPoints: NUM_POINTS })
		const eruptions = world.volcanism.eruptions
		const { sites } = world.presentTectonics!
		for (const e of eruptions) {
			expect(sites[e.volcano].active).toBe(true)
			expect(e.years).toBeGreaterThan(0)
			expect(e.years).toBeLessThanOrEqual(WINDOW_YEARS[e.vei])
			if (e.vei === 8) expect(e.supervolcano).toBe(true)
			if (e.supervolcano)
				expect(world.elevation_km[e.region]).toBeGreaterThan(0)
		}
		const again = generateWorld({ seed: SEED, numPoints: NUM_POINTS })
		expect(again.volcanism.eruptions).toEqual(eruptions)
	}, 900_000)
})
