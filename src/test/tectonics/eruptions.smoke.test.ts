import { describe, expect, it } from "vitest"
import { ERUPTIONS } from "@/model/geography/terrain/eruptions"
import type { VolcanoVent } from "@/model/geography/terrain/eruptions/types"
import type { GenesisWorld } from "@/model/pipelines/types"
import { generateWorld } from "./world-cache"

const SEEDS = [14963991, 20251107, 77031]
const NUM_POINTS = 60_000
const worlds = new Map<number, GenesisWorld>()

function world(seed: number): GenesisWorld {
	let w = worlds.get(seed)
	if (!w) {
		w = generateWorld({ seed, numPoints: NUM_POINTS })
		worlds.set(seed, w)
	}
	return w
}

describe("volcano catalog", () => {
	it("lists one volcano per active site, repeatably, with sane supervolcanoes", () => {
		for (const seed of SEEDS) {
			const w = world(seed)
			const volcanoes = w.volcanism.volcanoes
			const { sites } = w.presentTectonics!
			const active = sites.filter((site) => site.active).length
			expect(volcanoes.length).toBe(active)
			expect(new Set(volcanoes.map((v) => v.id)).size).toBe(volcanoes.length)
			const supers = volcanoes.filter((v) => v.supervolcano)
			expect(supers.length).toBeLessThanOrEqual(3)
			for (const v of supers)
				expect(w.elevation_km[v.region]).toBeGreaterThan(0)
			for (const v of volcanoes) {
				expect(v.last.years).toBeGreaterThan(0)
				expect(v.next.years).toBeGreaterThan(0)
				if (v.last.vei === 8) expect(v.supervolcano).toBe(true)
			}
			const again = generateWorld({ seed, numPoints: NUM_POINTS })
			expect(again.volcanism.volcanoes).toEqual(volcanoes)
		}
	}, 900_000)
})

describe("eruption draws", () => {
	it("matches the global rates for VEI 4 to 6 and keeps VEI 8 on supervolcanoes", () => {
		const count = 100_000
		const vents: VolcanoVent[] = Array.from({ length: count }, (_, id) => ({
			id,
			region: id,
			setting: id % 2 === 0 ? "arc" : "hotspot",
			supervolcano: id % 1000 === 0,
		}))
		const volcanoes = ERUPTIONS.catalog({
			vents,
			planetRadiusKm: 6371,
			seed: 1,
		})
		const supers = vents.filter((v) => v.supervolcano).length
		const arcs = count / 2
		const base = 0.544 / count
		const mid = (0.0731 + 0.0139 + 3.56e-4) / arcs
		const top = 5.9e-5 / supers
		const expected =
			((count - arcs) / base +
				(arcs - supers) / (base + mid) +
				supers / (base + mid + top)) /
			count
		const meanNext = volcanoes.reduce((sum, v) => sum + v.next.years, 0) / count
		expect(meanNext / expected).toBeGreaterThan(0.95)
		expect(meanNext / expected).toBeLessThan(1.05)
		const shares: Record<number, number> = {}
		for (const v of volcanoes)
			shares[v.next.vei] = (shares[v.next.vei] ?? 0) + 1
		const sum4 = shares[4] ?? 0
		expect(sum4 / count).toBeGreaterThan(0.8)
		for (const v of volcanoes) {
			if (v.next.vei === 8 || v.last.vei === 8)
				expect(v.supervolcano).toBe(true)
		}
	})
})
