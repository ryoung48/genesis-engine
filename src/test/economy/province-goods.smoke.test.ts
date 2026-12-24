import { beforeAll, describe, expect, it } from "vitest"
import { DEPOSIT_CONFIG } from "@/model/geography/terrain/deposit-config"
import { COMMODITIES } from "@/model/geography/terrain/deposits/commodities"
import type { GenesisWorld } from "@/model/pipelines/types"
import { GOODS } from "@/model/society/economy/goods"
import { SETTLEMENT_TUNING } from "@/model/society/settlement-tuning"
import { WORLD_CACHE } from "@/test/history-run/world-cache"
import { DEFAULT_WORLD_PARAMS } from "@/ui/genesis/generation/defaults"

const FORAGER_LEVEL = 0.4
const BRONZE_LEVEL = 1.47
const DEFAULT_LEVEL = 3.15
const MODERN_LEVEL = 7.8

function generate(leaderLevel: number): GenesisWorld {
	return WORLD_CACHE.generate({
		params: {
			...DEFAULT_WORLD_PARAMS,
			seed: 14963991,
			numPoints: 60_000,
			targetTechLevel: leaderLevel,
			tideLock: null,
		},
	})
}

function society(world: GenesisWorld) {
	const { provinceGoods, provinces, nations, population, urbanPopulation } =
		world
	const { locations, deposits, markets } = world
	if (
		!provinceGoods ||
		!provinces ||
		!nations ||
		!population ||
		!urbanPopulation ||
		!locations ||
		!deposits ||
		!markets
	)
		throw new Error("World has no trade goods")
	return {
		provinceGoods,
		provinces,
		nations,
		population,
		urbanPopulation,
		locations,
		deposits,
		markets,
	}
}

function made(good: number): boolean {
	return GOODS.all[good].inputs.length > 0
}

describe("province goods", () => {
	const worlds = new Map<number, GenesisWorld>()
	beforeAll(() => {
		for (const level of [
			FORAGER_LEVEL,
			BRONZE_LEVEL,
			DEFAULT_LEVEL,
			MODERN_LEVEL,
		])
			worlds.set(level, generate(level))
	}, 300_000)

	it("gives every province with land to live on one good of its age", () => {
		for (const [leaderLevel, world] of worlds) {
			const { provinceGoods, provinces } = society(world)
			provinceGoods.forEach((good, p) => {
				expect(good >= 0).toBe(!provinces.desolate[p])
				if (good < 0) return
				const { minTechLevel, maxTechLevel, key } = GOODS.all[good]
				expect(minTechLevel, key).toBeLessThanOrEqual(leaderLevel)
				expect(maxTechLevel, key).toBeGreaterThan(leaderLevel)
			})
		}
	})

	it("mines ores only from a moderate deposit", () => {
		for (const world of worlds.values()) {
			const { provinceGoods, provinces, locations, deposits } = society(world)
			const richest = new Float64Array(provinces.count)
			for (let region = 0; region < world.mesh.numRegions; region++) {
				const l = locations.regionLocation[region]
				if (l < 0) continue
				const p = locations.locationProvince[l]
				if (provinceGoods[p] < 0) continue
				const { ores } = GOODS.all[provinceGoods[p]]
				for (const ore of ores)
					richest[p] = Math.max(
						richest[p],
						COMMODITIES.richness({
							rows: deposits.rows,
							numRegions: world.mesh.numRegions,
							region,
							commodity: COMMODITIES.index[ore],
						}),
					)
			}
			provinceGoods.forEach((good, p) => {
				if (good < 0) return
				const { ores, key } = GOODS.all[good]
				// Pearls are fished, not mined, so gems may have no deposit.
				if (ores.length > 0 && key !== "gems")
					expect(richest[p], key).toBeGreaterThanOrEqual(
						DEPOSIT_CONFIG.grades[1],
					)
			})
		}
	})

	it("makes town goods only in large towns of states, and in all of them", () => {
		for (const [leaderLevel, world] of worlds) {
			const { provinceGoods, provinces, nations, population, urbanPopulation } =
				society(world)
			const minimum = 2 * SETTLEMENT_TUNING.at({ leaderLevel }).cityMin
			provinceGoods.forEach((good, p) => {
				if (good < 0) return
				const large =
					!provinces.desolate[p] &&
					nations.sovereign[p] >= 0 &&
					urbanPopulation[p] >= minimum
				if (made(good)) {
					expect(large).toBe(true)
					expect(GOODS.all[good].minTechLevel).toBeLessThanOrEqual(
						population.techLevel[p],
					)
				} else if (large) expect(population.techLevel[p]).toBeLessThan(0.625)
			})
		}
	})

	it("mines Bronze Age metals", () => {
		const world = worlds.get(BRONZE_LEVEL)
		if (!world) throw new Error("No Bronze Age world")
		const { provinceGoods } = society(world)
		const makers = (key: string) =>
			provinceGoods.filter((good) => good === GOODS.byKey(key)).length
		for (const key of ["copper", "tin_and_lead", "gold_and_silver"])
			expect(makers(key), key).toBeGreaterThan(0)
		expect(makers("iron")).toBe(0)
	})

	it("has only wild and dug goods before farming", () => {
		const { provinceGoods } = society(generate(FORAGER_LEVEL))
		const found = new Set(
			Array.from(provinceGoods)
				.filter((good) => good >= 0)
				.map((good) => GOODS.all[good].key),
		)
		expect([...found].sort()).toEqual([
			"fish",
			"furs_and_game",
			"gems",
			"ivory",
			"salt",
			"stone",
			"timber",
		])
	})
})
