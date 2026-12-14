import { mkdirSync, writeFileSync } from "node:fs"
import { describe, expect, it } from "vitest"
import { GENERATE_WORLD } from "@/model/pipelines/generate-world"
import type { GenesisWorld } from "@/model/pipelines/types"
import { GOODS } from "@/model/society/economy/goods"
import { MARKETS } from "@/model/society/economy/markets"
import { SETTLEMENT_TIER } from "@/model/society/economy/settlement-tier"
import { TRADE_PROFILE } from "@/model/society/economy/trade-profile"
import { IMPORTS } from "@/model/society/economy/trade-profile/imports"
import type { ImportEntry } from "@/model/society/economy/trade-profile/imports/types"
import { SUPPLY } from "@/model/society/economy/trade-profile/supply"
import type {
	ExportEntry,
	TradeProfileParams,
	TradeProfiles,
} from "@/model/society/economy/trade-profile/types"
import { DEFAULT_WORLD_PARAMS } from "@/ui/genesis/generation/defaults"

const SEEDS = [14963991, 777]
const OUT_DIR = "stats/trade-profile"
const G = GOODS.all.length
const FOOD = GOODS.categories.indexOf("food")
const LUXURY = GOODS.categories.indexOf("luxury")
const NEEDS = (["utilities", "construction", "military"] as const).map((name) =>
	GOODS.categories.indexOf(name),
)
const FLOAT32_SLACK = 1e-4

interface CheckParams {
	params: TradeProfileParams
	profiles: TradeProfiles
	markets: Int32Array
}

function inputs(world: GenesisWorld): TradeProfileParams {
	const { provinces, locations, nations, population, tradeGoods } = world
	if (
		!provinces ||
		!locations ||
		!nations ||
		!population ||
		!tradeGoods ||
		!world.urbanPopulation
	)
		throw new Error("world lacks society inputs")
	return {
		provinces,
		locations,
		mesh: world.mesh,
		sovereign: nations.sovereign,
		urbanPopulation: world.urbanPopulation,
		ruralPopulation: population.population,
		techLevel: population.techLevel,
		material: tradeGoods.material,
		settlementRegions: world.settlementRegions ?? null,
		routes: world.routes?.routes ?? [],
		planetRadiusKm: world.params.planetRadiusKm,
	}
}

function quantiles(values: number[]): Record<string, number> {
	const sorted = [...values].sort((a, b) => a - b)
	const at = (q: number) =>
		sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))] ?? 0
	return {
		n: sorted.length,
		p10: at(0.1),
		p50: at(0.5),
		p90: at(0.9),
		max: sorted.at(-1) ?? 0,
	}
}

function analyse({ params, profiles, markets }: CheckParams) {
	const { provinces, locations, sovereign, urbanPopulation, techLevel } = params
	const P = provinces.count
	const isState = (p: number) => !provinces.desolate[p] && sovereign[p] >= 0
	const exportsOf: ExportEntry[][] = []
	const craftsOf: number[][] = []
	const importsOf: ImportEntry[][] = []
	const exporter = new Uint8Array(P * G)
	for (let p = 0; p < P; p++) {
		exportsOf.push(TRADE_PROFILE.exports({ profiles, province: p }))
		craftsOf.push(TRADE_PROFILE.crafts({ profiles, province: p }))
		importsOf.push(TRADE_PROFILE.imports({ profiles, province: p }))
		for (const entry of exportsOf[p]) exporter[p * G + entry.good] = 1
	}
	const marketGoods = new Map<number, Set<number>>()
	for (let p = 0; p < P; p++) {
		if (markets[p] < 0) continue
		const goods = marketGoods.get(markets[p]) ?? new Set<number>()
		for (const entry of exportsOf[p]) goods.add(entry.good)
		marketGoods.set(markets[p], goods)
	}
	const state = SUPPLY.create({
		graph: SUPPLY.graph(params),
		exporter,
		provinceMarket: markets,
	})
	const hasSource = (p: number, good: number) => {
		const scope = SUPPLY.source({ state, province: p, good }).scope
		return scope !== "none" && scope !== "own"
	}
	const violations: Record<string, number> = {
		foodFlag: 0,
		rawExportMismatch: 0,
		stateless: 0,
		stapleFromFoodImporter: 0,
		outsideBeyondReach: 0,
		marketsDiffer: 0,
		marketScope: 0,
		slotOverflow: 0,
		repeatedCraft: 0,
		craftWithoutRecipe: 0,
		foodImport: 0,
		foodNotBulk: 0,
		needUncovered: 0,
		luxuryOverflow: 0,
		luxuryUntasted: 0,
		importAboveTech: 0,
		partnerLacksExport: 0,
		buyerMismatch: 0,
		importsOwnExport: 0,
		duplicateImport: 0,
		localTraded: 0,
	}

	const expected = MARKETS.assign({
		graph: provinces,
		urbanPopulation,
		provinceNation: sovereign,
	})
	violations.marketsDiffer = expected.filter((v, i) => v !== markets[i]).length

	const largest: Map<number, number>[] = Array.from(
		{ length: P },
		() => new Map(),
	)
	for (let l = 0; l < locations.count; l++) {
		const p = locations.locationProvince[l]
		if (p < 0 || !isState(p)) continue
		const g = GOODS.byLabel[params.material[l]]
		if (g < 0 || techLevel[p] < GOODS.all[g].depositTechLevel) continue
		if (profiles.foodImporter[p] && IMPORTS.isStaple(g)) continue
		if ((largest[p].get(g) ?? -1) < locations.size[l])
			largest[p].set(g, locations.size[l])
	}

	const buyersOf = new Map<number, number[]>()
	for (let p = 0; p < P; p++) {
		let rural = params.ruralPopulation[p]
		for (let k = provinces.adjOffset[p]; k < provinces.adjOffset[p + 1]; k++) {
			const q = provinces.adjList[k]
			if (!provinces.desolate[q] && urbanPopulation[q] <= 0)
				rural += params.ruralPopulation[q]
		}
		const urban = urbanPopulation[p]
		const flag =
			urban > 0 &&
			isState(p) &&
			urban / (urban + rural) > TRADE_PROFILE.foodImportUrbanShare
		if (flag !== (profiles.foodImporter[p] === 1)) violations.foodFlag++

		const exports = exportsOf[p]
		if (!isState(p) && exports.length > 0) violations.stateless++
		const raw = exports.filter((e) => e.source === "raw").map((e) => e.good)
		const want = [...largest[p]]
			.sort((a, b) => b[1] - a[1] || a[0] - b[0])
			.map(([g]) => g)
			.filter((g) => !GOODS.all[g].local)
		if (raw.join() !== want.join()) violations.rawExportMismatch++
		if (profiles.foodImporter[p] && raw.some(IMPORTS.isStaple))
			violations.stapleFromFoodImporter++

		for (const entry of exports)
			if (GOODS.all[entry.good].local) violations.localTraded++
		const crafts = craftsOf[p]
		if (crafts.length > SETTLEMENT_TIER.slots(profiles.tier[p]))
			violations.slotOverflow++
		if (new Set(crafts).size !== crafts.length) violations.repeatedCraft++
		const imports = importsOf[p]
		for (const entry of imports)
			if (GOODS.all[entry.good].local) violations.localTraded++
		const available = new Set([
			...exports.map((e) => e.good),
			...imports.map((e) => e.good),
			...crafts,
			...largest[p].keys(),
		])
		for (const craft of crafts) {
			const spec = GOODS.all[craft]
			const gated =
				spec.minTechLevel <= techLevel[p] &&
				(!spec.coastal || provinces.waterAccess[p] === 2)
			const ok =
				gated &&
				spec.recipes.some(
					(recipe, r) =>
						spec.recipeTechLevel[r] <= techLevel[p] &&
						Array.from(recipe).every((ingredient) => available.has(ingredient)),
				)
			if (!ok) violations.craftWithoutRecipe++
		}

		const food = imports.filter((e) => e.reason === "food")
		if (profiles.foodImporter[p]) {
			const staples = GOODS.all
				.map((good) => good.index)
				.filter((g) => IMPORTS.isStaple(g) && hasSource(p, g))
			const bulk = IMPORTS.bulkStaples.some((g) => hasSource(p, g))
			if (food.length !== (staples.length > 0 ? 1 : 0)) violations.foodImport++
			if (
				bulk &&
				food.length === 1 &&
				!IMPORTS.bulkStaples.includes(food[0].good)
			)
				violations.foodNotBulk++
		} else if (food.length > 0) violations.foodImport++

		if (urbanPopulation[p] > 0 && isState(p))
			for (const category of NEEDS) {
				const covers = (g: number) =>
					GOODS.all[g].coverage[category] > 0 &&
					GOODS.all[g].minTechLevel <= techLevel[p]
				if ([...available].some(covers)) continue
				if (
					GOODS.all.some(
						(good) => covers(good.index) && hasSource(p, good.index),
					)
				)
					violations.needUncovered++
			}
		const luxuries = imports.filter((e) => e.reason === "luxury")
		if (luxuries.length > profiles.tier[p]) violations.luxuryOverflow++
		for (const entry of luxuries)
			if (!(GOODS.all[entry.good].tasteUrban > 0)) violations.luxuryUntasted++

		const seen = new Set<number>()
		for (const entry of imports) {
			if (
				(entry.reason === "need" || entry.reason === "luxury") &&
				GOODS.all[entry.good].minTechLevel > techLevel[p]
			)
				violations.importAboveTech++
			if (seen.has(entry.good)) violations.duplicateImport++
			seen.add(entry.good)
			if (exporter[p * G + entry.good]) violations.importsOwnExport++
			if (!exporter[entry.partner * G + entry.good])
				violations.partnerLacksExport++
			if (
				entry.scope === "outside" &&
				entry.decimas > SUPPLY.reach(entry.good) + FLOAT32_SLACK
			)
				violations.outsideBeyondReach++
			const market = markets[p]
			const inMarket =
				market >= 0 && (marketGoods.get(market)?.has(entry.good) ?? false)
			if (
				inMarket &&
				(entry.scope !== "market" || markets[entry.partner] !== market)
			)
				violations.marketScope++
			const key = entry.partner * G + entry.good
			buyersOf.set(key, [...(buyersOf.get(key) ?? []), p])
		}
	}
	for (let p = 0; p < P; p++)
		for (const entry of exportsOf[p]) {
			const want = buyersOf.get(p * G + entry.good) ?? []
			if (want.join() !== entry.buyers.join()) violations.buyerMismatch++
		}

	const settlements = [...Array(P).keys()].filter(
		(p) => urbanPopulation[p] > 0 && isState(p),
	)
	const byTier = (fn: (p: number) => number) =>
		[0, 1, 2, 3].map((tier) => {
			const list = settlements.filter((p) => profiles.tier[p] === tier)
			return {
				tier,
				n: list.length,
				mean:
					list.length > 0
						? list.reduce((sum, p) => sum + fn(p), 0) / list.length
						: 0,
			}
		})
	const craftCounts: Record<string, number> = {}
	let allSlots = 0
	let industrySlots = 0
	for (const p of settlements)
		for (const g of craftsOf[p]) {
			craftCounts[GOODS.all[g].key] = (craftCounts[GOODS.all[g].key] ?? 0) + 1
			allSlots++
			if (GOODS.all[g].local) industrySlots++
		}
	const madeExports = settlements.reduce(
		(sum, p) => sum + exportsOf[p].filter((e) => e.source === "craft").length,
		0,
	)
	const allExports = settlements.reduce(
		(sum, p) => sum + exportsOf[p].length,
		0,
	)
	const allImports = settlements.flatMap((p) => importsOf[p])
	const ingredients = allImports.filter((e) => e.reason === "ingredient")
	const crafters = settlements.filter((p) => profiles.tier[p] >= 1)
	const signatures = new Set(
		crafters.map((p) => [...craftsOf[p]].sort((a, b) => a - b).join()),
	)
	const hinterlandShare = (p: number) => {
		let rural = params.ruralPopulation[p]
		for (let k = provinces.adjOffset[p]; k < provinces.adjOffset[p + 1]; k++) {
			const q = provinces.adjList[k]
			if (!provinces.desolate[q] && urbanPopulation[q] <= 0)
				rural += params.ruralPopulation[q]
		}
		return urbanPopulation[p] / (urbanPopulation[p] + rural)
	}
	return {
		violations,
		settlements: settlements.length,
		madeExportShare: allExports > 0 ? madeExports / allExports : 0,
		madeImportShare:
			allImports.length > 0
				? allImports.filter((e) => GOODS.all[e.good].recipes.length > 0)
						.length / allImports.length
				: 0,
		ingredientMarketShare:
			ingredients.length > 0
				? ingredients.filter((e) => e.scope === "market").length /
					ingredients.length
				: 0,
		distinctCraftSets:
			crafters.length > 0 ? signatures.size / crafters.length : 0,
		craftCounts: Object.fromEntries(
			Object.entries(craftCounts).sort((a, b) => b[1] - a[1]),
		),
		industryShare: allSlots > 0 ? industrySlots / allSlots : 0,
		filledSlotsByTier: byTier((p) => craftsOf[p].length),
		exportsByTier: byTier((p) => exportsOf[p].length),
		importsByTier: byTier((p) => importsOf[p].length),
		foodImportersByTier: byTier((p) => profiles.foodImporter[p]),
		hinterlandUrbanShare: quantiles(settlements.map(hinterlandShare)),
		importReasons: Object.fromEntries(
			["food", "need", "luxury", "ingredient"].map((reason) => [
				reason,
				allImports.filter((e) => e.reason === reason).length,
			]),
		),
		decimasByScope: {
			market: quantiles(
				allImports.filter((e) => e.scope === "market").map((e) => e.decimas),
			),
			outside: quantiles(
				allImports.filter((e) => e.scope === "outside").map((e) => e.decimas),
			),
		},
		luxuryWithTaste: GOODS.all.filter(
			(good) => good.coverage[LUXURY] > 0 && good.tasteUrban > 0,
		).length,
		stapleCount: GOODS.all.filter(
			(good) => good.coverage[FOOD] > 0 && IMPORTS.isStaple(good.index),
		).length,
	}
}

function sameArrays(a: TradeProfiles, b: TradeProfiles): boolean {
	return (Object.keys(a) as (keyof TradeProfiles)[]).every(
		(key) =>
			a[key].length === b[key].length &&
			a[key].every((v, i) => v === b[key][i]),
	)
}

describe("trade profiles", () => {
	it("builds settlement trade profiles on the default world and writes stats", () => {
		mkdirSync(OUT_DIR, { recursive: true })
		const results = SEEDS.map((seed) => {
			const world = GENERATE_WORLD.generateGenesisWorld({
				params: { seed, ...DEFAULT_WORLD_PARAMS, tideLock: null },
			})
			const profiles = world.tradeProfiles
			if (!profiles || !world.markets) throw new Error("no trade profiles")
			const timing = JSON.stringify(world.timings).match(
				/"trade-profiles","ms":([\d.]+)/,
			)
			const params = inputs(world)
			const started = performance.now()
			const again = TRADE_PROFILE.build(params)
			const rebuildMs = performance.now() - started
			const stats = {
				seed,
				stageMs: timing ? Number(timing[1]) : null,
				rebuildMs,
				deterministic:
					sameArrays(profiles, again.tradeProfiles) &&
					again.markets.every((v, i) => v === world.markets?.[i]),
				...analyse({ params, profiles, markets: world.markets }),
			}
			writeFileSync(`${OUT_DIR}/${seed}.json`, JSON.stringify(stats, null, 2))
			return stats
		})
		for (const stats of results) {
			expect(stats.deterministic).toBe(true)
			expect(stats.violations).toEqual(
				Object.fromEntries(
					Object.keys(stats.violations).map((key) => [key, 0]),
				),
			)
			expect(stats.stageMs ?? stats.rebuildMs).toBeLessThan(300)
		}
	}, 900_000)
})
