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
const IRON_LEVEL = 2.26
const DEFAULT_LEVEL = 3.15
const MODERN_LEVEL = 7.8
const G = GOODS.all.length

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
	const { locationGoods, goodShares, provinces, nations, population } = world
	const { urbanPopulation, waterAccess, locations, deposits } = world
	if (
		!locationGoods ||
		!goodShares ||
		!provinces ||
		!nations ||
		!population ||
		!urbanPopulation ||
		!waterAccess ||
		!locations ||
		!deposits
	)
		throw new Error("World has no trade goods")
	return {
		locationGoods,
		goodShares,
		provinces,
		nations,
		population,
		urbanPopulation,
		waterAccess,
		locations,
		deposits,
	}
}

function isCraft(good: number): boolean {
	return GOODS.all[good].inputs.length > 0
}

function makers(world: GenesisWorld): Map<string, number> {
	const counts = new Map(GOODS.all.map(({ key }) => [key, 0]))
	for (const good of society(world).locationGoods) {
		if (good < 0) continue
		const { key } = GOODS.all[good]
		counts.set(key, (counts.get(key) ?? 0) + 1)
	}
	return counts
}

describe("location goods", () => {
	const worlds = new Map<number, GenesisWorld>()
	const worldAt = (level: number) => {
		const world = worlds.get(level)
		if (!world) throw new Error(`No world at ${level}`)
		return world
	}
	beforeAll(() => {
		for (const level of [
			FORAGER_LEVEL,
			BRONZE_LEVEL,
			IRON_LEVEL,
			DEFAULT_LEVEL,
			MODERN_LEVEL,
		])
			worlds.set(level, generate(level))
	}, 300_000)

	it("gives every location with land to live on one good of its age", () => {
		for (const [leaderLevel, world] of worlds) {
			const { locationGoods, provinces, locations } = society(world)
			locationGoods.forEach((good, l) => {
				const province = locations.locationProvince[l]
				expect(good >= 0).toBe(
					!provinces.desolate[province] && locations.size[l] > 0,
				)
				if (good < 0) return
				const { minTechLevel, maxTechLevel, key } = GOODS.all[good]
				expect(minTechLevel, key).toBeLessThanOrEqual(leaderLevel)
				expect(maxTechLevel, key).toBeGreaterThan(leaderLevel)
			})
		}
	})

	it("mines ores only from a moderate deposit in the location", () => {
		for (const world of worlds.values()) {
			const { locationGoods, locations, deposits } = society(world)
			const richest = new Float64Array(locations.count)
			for (let region = 0; region < world.mesh.numRegions; region++) {
				const l = locations.regionLocation[region]
				if (l < 0 || locationGoods[l] < 0) continue
				for (const ore of GOODS.all[locationGoods[l]].ores)
					richest[l] = Math.max(
						richest[l],
						COMMODITIES.richness({
							rows: deposits.rows,
							numRegions: world.mesh.numRegions,
							region,
							commodity: COMMODITIES.index[ore],
						}),
					)
			}
			locationGoods.forEach((good, l) => {
				if (good >= 0 && GOODS.all[good].ores.length > 0)
					expect(richest[l], GOODS.all[good].key).toBeGreaterThanOrEqual(
						DEPOSIT_CONFIG.grades[1],
					)
			})
		}
	})

	it("makes crafts in every city of a state, and nowhere else", () => {
		for (const [leaderLevel, world] of worlds) {
			const { locationGoods, provinces, nations, population } = society(world)
			const { urbanPopulation, waterAccess, locations } = society(world)
			const { cityMin } = SETTLEMENT_TUNING.at({ leaderLevel })
			const crafts = Array.from({ length: provinces.count }, (): number[] => [])
			const raw = new Int32Array(provinces.count)
			locationGoods.forEach((good, l) => {
				if (good < 0) return
				const province = locations.locationProvince[l]
				if (isCraft(good)) crafts[province].push(good)
				else raw[province]++
			})
			crafts.forEach((made, p) => {
				const urban = urbanPopulation[p]
				const city = nations.sovereign[p] >= 0 && urban >= cityMin
				if (city && !provinces.desolate[p] && population.techLevel[p] >= 0.625)
					expect(made.length).toBeGreaterThan(0)
				if (!city) expect(made).toHaveLength(0)
				if (made.length > 1) expect(raw[p]).toBeGreaterThan(0)
				expect(new Set(made).size).toBe(made.length)
				expect(made.length).toBeLessThanOrEqual(
					1 + Math.max(0, Math.log2(urban / cityMin)),
				)
				for (const good of made) {
					const { rare, coastal, minTechLevel, key } = GOODS.all[good]
					expect(population.techLevel[p], key).toBeGreaterThanOrEqual(
						minTechLevel,
					)
					if (rare) expect(urban, key).toBeGreaterThanOrEqual(4 * cityMin)
					if (coastal) expect(waterAccess[p], key).toBe(2)
				}
			})
		}
	})

	it("keeps fine cloth and the other rare crafts rarer than everyday ones", () => {
		for (const level of [IRON_LEVEL, DEFAULT_LEVEL, MODERN_LEVEL]) {
			const counts = makers(worldAt(level))
			const cloth = counts.get("cloth") ?? 0
			expect(cloth).toBeGreaterThan(10)
			for (const { key, rare } of GOODS.all)
				if (rare) expect(counts.get(key), key).toBeLessThan(cloth / 2)
			expect(counts.get("fine_cloth")).toBeGreaterThan(0)
		}
	})

	it("splits each province's people over its locations' goods", () => {
		const world = worldAt(DEFAULT_LEVEL)
		const { locationGoods, goodShares, provinces } = society(world)
		const { locations, population, urbanPopulation } = society(world)
		const here = Array.from(
			{ length: provinces.count },
			() => new Set<number>(),
		)
		locationGoods.forEach((good, l) => {
			if (good >= 0) here[locations.locationProvince[l]].add(good)
		})
		here.forEach((goods, p) => {
			if (goods.size === 0) return
			let total = 0
			let crafted = 0
			for (let g = 0; g < G; g++) {
				const share = goodShares[p * G + g]
				if (!goods.has(g)) expect(share).toBe(0)
				total += share
				if (isCraft(g)) crafted += share
			}
			expect(total).toBeCloseTo(1, 5)
			const kinds = new Set([...goods].map(isCraft))
			if (kinds.size === 2)
				expect(crafted).toBeCloseTo(
					Math.min(1, urbanPopulation[p] / population.population[p]),
					5,
				)
		})
	})

	it("mines Bronze Age metals", () => {
		const counts = makers(worldAt(BRONZE_LEVEL))
		// This world's tin lies where nobody mines until the industrial age.
		for (const key of ["copper", "lead", "gold"])
			expect(counts.get(key), key).toBeGreaterThan(0)
		expect(counts.get("iron")).toBe(0)
	})

	it("has only wild and dug goods before farming", () => {
		const found = [...makers(worldAt(FORAGER_LEVEL))]
			.filter(([, count]) => count > 0)
			.map(([key]) => key)
		expect(found.sort()).toEqual([
			"clay",
			"fish",
			"fur",
			"gems",
			"honey",
			"ivory",
			"lumber",
			"salt",
			"sand",
			"stone",
			"wild_game",
		])
	})
})
