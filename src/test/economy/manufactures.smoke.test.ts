import { mkdirSync, writeFileSync } from "node:fs"
import { describe, expect, it } from "vitest"
import { GENERATE_WORLD } from "@/model/pipelines/generate-world"
import type { GenesisWorld } from "@/model/pipelines/types"
import { DEMAND } from "@/model/society/economy/demand"
import { ECONOMY_TUNING } from "@/model/society/economy/economy-tuning"
import { GOODS } from "@/model/society/economy/goods"
import { MANUFACTURES } from "@/model/society/economy/manufactures"
import type { PassResult } from "@/model/society/economy/manufactures/pass/types"
import type {
	EconomyDiagnostics,
	Manufactures,
	ManufacturesParams,
} from "@/model/society/economy/manufactures/types"
import { MARKETS } from "@/model/society/economy/markets"
import { PRODUCTION } from "@/model/society/economy/production"
import { DEFAULT_WORLD_PARAMS } from "@/ui/genesis/generation/defaults"

const SEEDS = [14963991, 777]
const OUT_DIR = "stats/manufactures"
const G = GOODS.all.length
const C = GOODS.categories.length
const LUXURY = GOODS.categories.indexOf("luxury")
const FOOD = GOODS.categories.indexOf("food")
const MAX_SLOTS = 6
const SLOTS_BY_TIER = [0, 1, 3, 6]
const HOP_BUCKETS = ["1", "2", "3", "4+"]
const ARTILLERY = GOODS.all.findIndex((good) => good.key === "artillery")

interface AnalyseParams {
	world: GenesisWorld
	mf: Manufactures
	diagnostics: EconomyDiagnostics
	again: Manufactures
}

interface ShortestHopsParams {
	origin: number
	mf: Manufactures
}

interface MadeBreakdownParams {
	diagnostics: EconomyDiagnostics
	pass: PassResult
}

interface FillSpreadParams {
	diagnostics: EconomyDiagnostics
	pass: PassResult
	reference: Float64Array
}

interface SlotShareParams {
	diagnostics: EconomyDiagnostics
	pass: PassResult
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

function params(world: GenesisWorld): ManufacturesParams {
	const {
		provinces,
		locations,
		nations,
		population,
		tradeGoods,
		urbanPopulation,
	} = world
	if (
		!provinces ||
		!locations ||
		!nations ||
		!population ||
		!tradeGoods ||
		!urbanPopulation
	)
		throw new Error("world lacks society inputs")
	return {
		provinces,
		locations,
		mesh: world.mesh,
		sovereign: nations.sovereign,
		urbanPopulation,
		ruralPopulation: population.population,
		techLevel: population.techLevel,
		material: tradeGoods.material,
		settlementRegions: world.settlementRegions ?? null,
		planetRadiusKm: world.params.planetRadiusKm,
	}
}

function goodCategory(good: number): string {
	let best = -1
	let bestCoverage = 0
	GOODS.all[good].coverage.forEach((coverage, c) => {
		if (coverage > bestCoverage) {
			bestCoverage = coverage
			best = c
		}
	})
	return best < 0 ? "input" : GOODS.categories[best]
}

function madeBreakdown({ diagnostics, pass }: MadeBreakdownParams) {
	const { input } = diagnostics
	const M = input.marketCount
	let potential = 0
	let output = 0
	const lossByIngredient: Record<string, number> = {}
	for (let t = 0; t < input.settlementProvince.length; t++)
		for (let s = t * MAX_SLOTS; s < (t + 1) * MAX_SLOTS; s++) {
			const g = pass.slots.good[s]
			if (g < 0) continue
			const value = GOODS.all[g].value
			potential += pass.slots.potential[s] * value
			output += pass.slots.output[s] * value
			const m = input.settlementMarket[t]
			let binding = -1
			let fill = 1 - 1e-9
			for (const ingredient of GOODS.all[g].recipes[pass.slots.recipe[s]])
				if (pass.inputFill[m * G + ingredient] < fill) {
					fill = pass.inputFill[m * G + ingredient]
					binding = ingredient
				}
			if (binding >= 0) {
				const key = GOODS.all[binding].key
				lossByIngredient[key] =
					(lossByIngredient[key] ?? 0) +
					(pass.slots.potential[s] - pass.slots.output[s]) * value
			}
		}
	let raw = 0
	let madeAtPrice = 0
	let totalAtPrice = 0
	for (let i = 0; i < M * G; i++) {
		raw += (input.ruralRaw[i] + input.urbanRaw[i]) * GOODS.all[i % G].value
		madeAtPrice += pass.made[i] * pass.price[i]
		totalAtPrice += pass.production[i] * pass.price[i]
	}
	return {
		potentialValue: potential,
		outputValue: output,
		capLossShare: potential > 0 ? 1 - output / potential : 0,
		lossByBindingIngredient: Object.fromEntries(
			Object.entries(lossByIngredient)
				.sort((a, b) => b[1] - a[1])
				.slice(0, 8),
		),
		madeShareAtValue: output / (raw + output),
		madeShareAtPrice: totalAtPrice > 0 ? madeAtPrice / totalAtPrice : 0,
	}
}

function fillSpread({ diagnostics, pass, reference }: FillSpreadParams) {
	const { input } = diagnostics
	const planned = new Float64Array(G)
	for (let t = 0; t < input.settlementProvince.length; t++)
		for (let s = t * MAX_SLOTS; s < (t + 1) * MAX_SLOTS; s++)
			if (pass.slots.good[s] >= 0)
				planned[pass.slots.good[s]] += pass.slots.potential[s]
	const units = new Float64Array(G)
	for (let i = 0; i < reference.length; i++) units[i % G] += reference[i]
	let referenceValue = 0
	let capacityValue = 0
	const fills: number[] = []
	const slots: Record<string, number> = {}
	GOODS.all.forEach((good, g) => {
		if (good.recipes.length === 0) return
		referenceValue += units[g] * good.value
		capacityValue += planned[g] * good.value
		if (units[g] > 0) fills.push(planned[g] / units[g])
		slots[good.key] = pass.slots.good.filter((x) => x === g).length
	})
	const sorted = fills.sort((a, b) => a - b)
	return {
		referenceValue,
		capacityValue,
		referenceOverCapacity:
			capacityValue > 0 ? referenceValue / capacityValue : null,
		fillMin: sorted[0] ?? null,
		fillMedian: sorted[Math.floor(sorted.length / 2)] ?? null,
		fillMax: sorted.at(-1) ?? null,
		slotsByGood: slots,
	}
}

function slotShares({ diagnostics, pass }: SlotShareParams) {
	const { input } = diagnostics
	const slots = [0, 0, 0, 0]
	const filled = [0, 0, 0, 0]
	for (let t = 0; t < input.settlementProvince.length; t++) {
		const tier = SLOTS_BY_TIER.indexOf(input.settlementSlots[t])
		slots[tier] += input.settlementSlots[t]
		for (let s = 0; s < input.settlementSlots[t]; s++)
			if (pass.slots.good[t * MAX_SLOTS + s] >= 0) filled[tier]++
	}
	return {
		emptyShareByTier: Object.fromEntries(
			["village", "town", "city", "metropolis"].map((name, tier) => [
				name,
				slots[tier] > 0 ? 1 - filled[tier] / slots[tier] : null,
			]),
		),
	}
}

function diversity({ diagnostics, pass }: SlotShareParams) {
	const { sets } = diagnostics
	const candidate = new Set<number>()
	for (let i = 0; i < sets.candidate.length; i++)
		if (sets.candidate[i]) candidate.add(i % G)
	const producers = new Set<number>()
	for (const g of pass.slots.good) if (g >= 0) producers.add(g)
	const missing = [...candidate]
		.filter((g) => !producers.has(g))
		.map((g) => GOODS.all[g].key)
	return {
		share: candidate.size > 0 ? 1 - missing.length / candidate.size : 1,
		candidateGoods: candidate.size,
		missing,
	}
}

function shortestHops({ origin, mf }: ShortestHopsParams): Int32Array {
	const M = mf.marketCount
	const dist = new Float64Array(M).fill(Number.POSITIVE_INFINITY)
	const hops = new Int32Array(M)
	const done = new Uint8Array(M)
	dist[origin] = 0
	for (;;) {
		let best = -1
		for (let k = 0; k < M; k++)
			if (!done[k] && dist[k] < Number.POSITIVE_INFINITY)
				if (best < 0 || dist[k] < dist[best]) best = k
		if (best < 0) break
		done[best] = 1
		for (let e = mf.linkOffset[best]; e < mf.linkOffset[best + 1]; e++) {
			const n = mf.linkList[e]
			const through = dist[best] + mf.linkDecimas[e]
			if (through < dist[n]) {
				dist[n] = through
				hops[n] = hops[best] + 1
			}
		}
	}
	return hops
}

function analyse({ world, mf, diagnostics, again }: AnalyseParams) {
	const M = mf.marketCount
	const P = world.provinces?.count ?? 0
	const { input, sets, distances, consumers, first, second } = diagnostics
	const { reachMultiple } = ECONOMY_TUNING
	const violations = {
		recipeIngredientUnreachable: 0,
		ingredientOveruse: 0,
		outputAbovePotential: 0,
		nondeterministic: 0,
		replayMismatch: 0,
		plannedAboveBound: 0,
		releasedAboveGlut: 0,
		needAboveUnits: 0,
		spendingAboveIncome: 0,
		foodNotFull: 0,
		exportsAboveSupply: 0,
		routeExportMismatch: 0,
		routeImportMismatch: 0,
		routeBeyondReach: 0,
		routeHopsMismatch: 0,
		shipmentAboveNeed: 0,
		priceOutOfBounds: 0,
		priceFormulaMismatch: 0,
		needsMetOutOfRange: 0,
		needsMetAboveAssigned: 0,
		strandedLuxury: 0,
		tradeBalanceMismatch: 0,
		negativeSavings: 0,
		inlandNaval: 0,
		duplicateSlotGood: 0,
		settlementTradeMismatch: 0,
	}
	const production = second.production

	for (let t = 0; t < input.settlementProvince.length; t++) {
		const m = input.settlementMarket[t]
		const seen = new Set<number>()
		for (let s = t * MAX_SLOTS; s < (t + 1) * MAX_SLOTS; s++) {
			const g = second.slots.good[s]
			if (g < 0) continue
			if (seen.has(g)) violations.duplicateSlotGood++
			seen.add(g)
			const recipe = second.slots.recipe[s]
			let factor = 1
			for (const ingredient of GOODS.all[g].recipes[recipe]) {
				if (!sets.reach[m * G + ingredient])
					violations.recipeIngredientUnreachable++
				factor = Math.min(factor, second.inputFill[m * G + ingredient])
			}
			const expected = second.slots.potential[s] * factor
			if (
				second.slots.output[s] > expected * (1 + 1e-9) + 1e-12 ||
				second.slots.output[s] > second.slots.potential[s] * (1 + 1e-9)
			)
				violations.outputAbovePotential++
			if (
				GOODS.all[g].coastal &&
				world.provinces?.waterAccess[input.settlementProvince[t]] !== 2
			)
				violations.inlandNaval++
		}
	}
	for (let i = 0; i < M * G; i++)
		if (
			second.used[i] >
			production[i] + second.imports[i] + 1e-9 * Math.max(1, production[i])
		)
			violations.ingredientOveruse++

	const sameBuffers = (a: ArrayBufferView, b: ArrayBufferView) =>
		Buffer.compare(
			Buffer.from(a.buffer, a.byteOffset, a.byteLength),
			Buffer.from(b.buffer, b.byteOffset, b.byteLength),
		) === 0
	for (const key of [
		"price",
		"flow",
		"routeAmount",
		"slotGood",
		"made",
		"needDemand",
		"needsMet",
	] as const)
		if (!sameBuffers(mf[key], again[key])) violations.nondeterministic++

	const exportDemand = PRODUCTION.exportDemand({
		marketCount: M,
		unmet: first.unmet,
		candidate: sets.candidate,
		distance: distances.decimas,
		reachDecimas: distances.reachDecimas,
	})
	const short = first.unmet.map((unmet, i) => unmet + exportDemand[i])
	for (let i = 0; i < M * G; i++)
		if (Math.abs(short[i] - diagnostics.short[i]) > 1e-9)
			violations.replayMismatch++
	const replay = PRODUCTION.adjustSlots({
		input,
		sets,
		price: first.price,
		previous: first.slots,
		glut: first.unsold,
		short,
	})
	for (let s = 0; s < replay.slots.good.length; s++)
		if (
			replay.slots.good[s] !== second.slots.good[s] ||
			replay.slots.recipe[s] !== second.slots.recipe[s]
		)
			violations.replayMismatch++
	const releasedPotential = new Float64Array(M * G)
	const addedPotential = new Float64Array(M * G)
	const largestAdded = new Float64Array(M * G)
	for (let t = 0; t < input.settlementProvince.length; t++)
		for (let s = t * MAX_SLOTS; s < (t + 1) * MAX_SLOTS; s++) {
			const m = input.settlementMarket[t]
			const before = first.slots.good[s]
			const after = second.slots.good[s]
			if (before === after) continue
			if (before >= 0)
				releasedPotential[m * G + before] += first.slots.potential[s]
			if (after >= 0) {
				const i = m * G + after
				addedPotential[i] += second.slots.potential[s]
				largestAdded[i] = Math.max(largestAdded[i], second.slots.potential[s])
			}
		}
	for (let i = 0; i < M * G; i++) {
		if (releasedPotential[i] > first.unsold[i] * (1 + 1e-9) + 1e-9)
			violations.releasedAboveGlut++
		if (addedPotential[i] > short[i] + largestAdded[i] + 1e-9)
			violations.plannedAboveBound++
	}

	const needTotals = new Float64Array(C)
	for (let i = 0; i < consumers.count; i++) {
		let spent = 0
		for (let c = 0; c < C; c++) {
			let coverage = 0
			for (let g = 0; g < G; g++)
				coverage +=
					second.assigned[(i * C + c) * G + g] * GOODS.all[g].coverage[c]
			if (coverage > diagnostics.needUnits[i * C + c] * (1 + 1e-9) + 1e-12)
				violations.needAboveUnits++
			needTotals[c] += diagnostics.needUnits[i * C + c]
		}
		spent = second.affordability.spending[i]
		const food = second.affordability.factor[i * C + FOOD]
		if (Math.abs(food - 1) > 1e-12) violations.foodNotFull++
		for (let c = 0; c < C; c++)
			if (
				c !== FOOD &&
				spent > second.income[i] * (1 + 1e-9) + 1e-12 &&
				second.affordability.factor[i * C + c] > 1e-12
			)
				violations.spendingAboveIncome++
	}

	const outFlow = new Float64Array(M * G)
	const inFlow = new Float64Array(M * G)
	let totalExports = 0
	let totalImports = 0
	for (let i = 0; i < M * G; i++) {
		totalExports += second.exports[i]
		totalImports += second.imports[i]
		if (
			second.exports[i] >
			production[i] + second.imports[i] + 1e-9 * Math.max(1, production[i])
		)
			violations.exportsAboveSupply++
		const cap =
			second.ingredientDemand[i] + second.needDemand[i] + second.exports[i]
		if (second.imports[i] > cap * (1 + 1e-9) + 1e-9)
			violations.shipmentAboveNeed++
	}
	const hopCache = new Map<number, Int32Array>()
	const hopsFrom = (origin: number) => {
		const cached = hopCache.get(origin)
		if (cached) return cached
		const hops = shortestHops({ origin, mf })
		hopCache.set(origin, hops)
		return hops
	}
	const hopValue: Record<string, number[]> = {}
	let shippedValue = 0
	const goodValueShipped = new Float64Array(G)
	for (let k = 0; k < mf.routeAmount.length; k++) {
		const o = mf.routeOrigin[k]
		const d = mf.routeDestination[k]
		const g = mf.routeGood[k]
		outFlow[o * G + g] += mf.routeAmount[k]
		inFlow[d * G + g] += mf.routeAmount[k]
		const carriage = GOODS.all[g].carriage * distances.decimas[o * M + d]
		if (carriage > reachMultiple * GOODS.all[g].value * (1 + 1e-9))
			violations.routeBeyondReach++
		if (mf.routeHops[k] !== hopsFrom(o)[d]) violations.routeHopsMismatch++
		const value = mf.routeAmount[k] * GOODS.all[g].value
		shippedValue += value
		goodValueShipped[g] += value
		const bucket = Math.min(4, mf.routeHops[k]) - 1
		const row = (hopValue[goodCategory(g)] ??= [0, 0, 0, 0])
		row[bucket] += mf.routeAmount[k] * mf.price[o * G + g]
	}
	for (let i = 0; i < M * G; i++) {
		const tolerance = 1e-4 * Math.max(1, second.exports[i], second.imports[i])
		if (Math.abs(outFlow[i] - second.exports[i]) > tolerance)
			violations.routeExportMismatch++
		if (Math.abs(inFlow[i] - second.imports[i]) > tolerance)
			violations.routeImportMismatch++
	}
	const worldTradeGap =
		Math.abs(totalExports - totalImports) / Math.max(1, totalExports)
	for (let m = 0; m < M; m++) {
		const total = mf.exportValue[m] + mf.importValue[m]
		const expected =
			total > 0 ? (mf.exportValue[m] - mf.importValue[m]) / total : 0
		if (Math.abs(expected - mf.tradeBalance[m]) > 1e-4)
			violations.tradeBalanceMismatch++
	}

	for (let i = 0; i < M * G; i++) {
		const value = GOODS.all[i % G].value
		const p = second.price[i]
		if (p < 0.2 * value * (1 - 1e-9) || p > 5 * value * (1 + 1e-9))
			violations.priceOutOfBounds++
	}
	for (let k = 0; k < 100; k++) {
		const i = Math.floor(((k + 0.5) * M * G) / 100)
		const supply = Math.max(
			0,
			production[i] + second.imports[i] - second.exports[i],
		)
		const value = GOODS.all[i % G].value
		const demand = second.ingredientDemand[i] + second.needDemand[i]
		const expected =
			demand <= 0 && supply <= 0
				? value
				: value *
					Math.min(
						5,
						Math.max(
							0.2,
							(supply <= 0 ? Number.POSITIVE_INFINITY : demand / supply) ** 1.5,
						),
					)
		if (Math.abs(expected - mf.price[i]) > 1e-4 * expected)
			violations.priceFormulaMismatch++
	}

	const assignedByProvince = new Float64Array(P * G)
	for (let i = 0; i < consumers.count; i++)
		for (let c = 0; c < C; c++)
			for (let g = 0; g < G; g++)
				assignedByProvince[consumers.province[i] * G + g] +=
					second.assigned[(i * C + c) * G + g]
	for (let p = 0; p < P; p++) {
		if (mf.marketOfProvince[p] < 0) continue
		let met = 0
		let ceiling = 0
		for (let c = 0; c < C; c++) {
			const share = mf.needsMet[p * C + c]
			if (Number.isNaN(share)) continue
			if (share < 0 || share > 1 + 1e-6) violations.needsMetOutOfRange++
			met += share * (mf.needUnits[p * C + c] + mf.ruralNeedUnits[p * C + c])
		}
		const overall = mf.needsMetOverall[p]
		if (!Number.isNaN(overall) && (overall < 0 || overall > 1 + 1e-6))
			violations.needsMetOutOfRange++
		for (let g = 0; g < G; g++)
			ceiling +=
				assignedByProvince[p * G + g] *
				Math.max(...Array.from(GOODS.all[g].coverage))
		if (met > ceiling * (1 + 1e-4) + 1e-6) violations.needsMetAboveAssigned++
	}

	for (let i = 0; i < consumers.count; i++) {
		const m = consumers.market[i]
		for (let g = 0; g < G; g++) {
			if (second.assigned[(i * C + LUXURY) * G + g] <= 0) continue
			let sourced = false
			for (let s = 0; s < M && !sourced; s++)
				sourced =
					production[s * G + g] > 0 &&
					distances.decimas[s * M + m] <= distances.reachDecimas[g]
			if (!sourced) violations.strandedLuxury++
		}
	}

	const locIndex = MANUFACTURES.provinceLocations({
		provinces: { count: P },
		locations: world.locations ?? {
			count: 0,
			locationProvince: new Int32Array(0),
		},
	})
	const exportedByMarket = new Float64Array(M * G)
	for (let p = 0; p < P; p++) {
		const m = mf.marketOfProvince[p]
		if (m < 0 || (world.urbanPopulation?.[p] ?? 0) <= 0) continue
		if (mf.savings[p] < -1e-6) violations.negativeSavings++
		for (const row of MANUFACTURES.settlementTrade({
			manufactures: mf,
			province: p,
			locationIndex: locIndex,
		}))
			exportedByMarket[m * G + row.good] += row.exported
	}
	for (let i = 0; i < M * G; i++)
		if (exportedByMarket[i] > mf.exports[i] * (1 + 1e-3) + 1e-3)
			violations.settlementTradeMismatch++

	let outputValue = 0
	let madeValue = 0
	let unsoldValue = 0
	let potentialMadeValue = 0
	const marketProduction = new Float64Array(M)
	const marketExport = new Float64Array(M)
	const priceShares: number[] = []
	const categoryTrade: Record<string, number> = {}
	for (let i = 0; i < M * G; i++) {
		const p = mf.price[i]
		const supplied = production[i] + mf.imports[i] > 0
		outputValue += production[i] * p
		madeValue += second.made[i] * p
		unsoldValue += mf.unsold[i] * p
		marketProduction[Math.floor(i / G)] += production[i] * p
		marketExport[Math.floor(i / G)] += mf.exports[i] * p
		if (supplied) priceShares.push(p / GOODS.all[i % G].value)
	}
	for (let s = 0; s < second.slots.good.length; s++)
		if (second.slots.good[s] >= 0)
			potentialMadeValue +=
				second.slots.potential[s] * GOODS.all[second.slots.good[s]].value
	const tradeShare = Array.from(marketProduction, (value, m) =>
		value > 0 ? marketExport[m] / value : 0,
	)
	for (const [category, buckets] of Object.entries(hopValue)) {
		const total = buckets.reduce((a, b) => a + b, 0)
		categoryTrade[category] = total
	}
	const hopShares = Object.fromEntries(
		Object.entries(hopValue).map(([category, buckets]) => {
			const total = buckets.reduce((a, b) => a + b, 0)
			return [
				category,
				Object.fromEntries(
					HOP_BUCKETS.map((label, k) => [
						label,
						total > 0 ? buckets[k] / total : 0,
					]),
				),
			]
		}),
	)

	const needsMetByCategory: Record<string, number> = {}
	GOODS.categories.forEach((category, c) => {
		let needed = 0
		let met = 0
		for (let m = 0; m < M; m++) {
			needed += mf.need[m * C + c]
			met += Math.min(mf.supplied[m * C + c], mf.need[m * C + c])
		}
		needsMetByCategory[category] = needed > 0 ? met / needed : 1
	})
	const firstMet = DEMAND.met({
		consumers,
		assigned: first.assigned,
		needUnits: diagnostics.needUnits,
		fill: first.needFill,
		provinceCount: P,
		marketCount: M,
	})
	const firstPassNeedsMet: Record<string, number> = {}
	GOODS.categories.forEach((category, c) => {
		let needed = 0
		let met = 0
		for (let m = 0; m < M; m++) {
			needed += firstMet.need[m * C + c]
			met += Math.min(firstMet.supplied[m * C + c], firstMet.need[m * C + c])
		}
		firstPassNeedsMet[category] = needed > 0 ? met / needed : 1
	})
	let madeAtValue = 0
	let outputAtValue = 0
	for (let i = 0; i < M * G; i++) {
		madeAtValue += second.made[i] * GOODS.all[i % G].value
		outputAtValue += production[i] * GOODS.all[i % G].value
	}
	const ruralRatio: number[] = []
	const otherFactor: number[] = []
	const foodFactor: number[] = []
	for (let i = 0; i < consumers.count; i++) {
		otherFactor.push(second.affordability.factor[i * C + 1])
		foodFactor.push(second.affordability.factor[i * C + FOOD])
		if (i >= consumers.settlements)
			ruralRatio.push(
				second.income[i] /
					(consumers.points[i] *
						ECONOMY_TUNING.ruralValuePerPoint *
						consumers.productivity[i]),
			)
	}
	const foodMet: number[] = []
	for (let p = 0; p < P; p++) {
		const share = mf.needsMet[p * C + FOOD]
		if (!Number.isNaN(share)) foodMet.push(share)
	}

	let marketsWithLuxury = 0
	let marketsWithLuxuryImports = 0
	for (let m = 0; m < M; m++) {
		let local = false
		let imported = false
		for (let g = 0; g < G; g++) {
			if (GOODS.all[g].coverage[LUXURY] <= 0) continue
			if (production[m * G + g] > 0) local = true
			if (mf.imports[m * G + g] > 0) imported = true
		}
		if (local) marketsWithLuxury++
		if (local && imported) marketsWithLuxuryImports++
	}

	const slotsChanged = (() => {
		let changed = 0
		for (let s = 0; s < first.slots.good.length; s++)
			if (first.slots.good[s] !== second.slots.good[s]) changed++
		return changed
	})()
	const artilleryFirst = first.slots.good.filter((g) => g === ARTILLERY).length
	const artillerySecond = second.slots.good.filter(
		(g) => g === ARTILLERY,
	).length
	let urbanRawWorkers = 0
	let workforceTotal = 0
	for (let l = 0; l < (world.locations?.count ?? 0); l++)
		urbanRawWorkers += mf.urbanRawWorkers[l]
	for (let p = 0; p < P; p++) workforceTotal += mf.workforce[p]
	const madeCounts: Record<string, number> = {}
	for (const g of mf.slotGood)
		if (g !== 255)
			madeCounts[GOODS.all[g].key] = (madeCounts[GOODS.all[g].key] ?? 0) + 1
	const inputShort = (() => {
		let short = 0
		for (let i = 0; i < M * G; i++) if (mf.inputFill[i] < 1 - 1e-6) short++
		return short
	})()

	return {
		markets: M,
		settlements: input.settlementProvince.length,
		violations,
		worldTradeGap,
		needsMetByCategory,
		foodNeedsMet: quantiles(foodMet),
		unsoldShare: outputValue > 0 ? unsoldValue / outputValue : 0,
		tradeShareP50: quantiles(tradeShare).p50,
		tradeShare: quantiles(tradeShare),
		priceOverValue: quantiles(priceShares),
		hopShares,
		hopTradeValueByCategory: categoryTrade,
		luxuryRoutes3PlusShare:
			(hopShares.luxury?.["3"] ?? 0) + (hopShares.luxury?.["4+"] ?? 0),
		foodRoutes3PlusShare:
			(hopShares.food?.["3"] ?? 0) + (hopShares.food?.["4+"] ?? 0),
		firstPassNeedsMet,
		slotAdjustment: Object.fromEntries(
			GOODS.all
				.map((good, g) => [good.key, g] as const)
				.filter(([, g]) => GOODS.all[g].recipes.length > 0)
				.map(([key, g]) => [
					key,
					{ released: diagnostics.released[g], added: diagnostics.added[g] },
				]),
		),
		fillSpread: {
			first: fillSpread({
				diagnostics,
				pass: first,
				reference: diagnostics.firstReference,
			}),
			second: fillSpread({
				diagnostics,
				pass: second,
				reference: diagnostics.short,
			}),
		},
		foodNeedsMetTail: (() => {
			const sorted = [...foodMet].sort((a, b) => a - b)
			const at = (q: number) =>
				sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))] ?? 0
			return {
				p01: at(0.01),
				p05: at(0.05),
				p10: at(0.1),
				p50: at(0.5),
				below05: sorted.filter((v) => v < 0.5).length,
			}
		})(),
		affordabilityNonFood: quantiles(otherFactor),
		affordabilityFood: quantiles(foodFactor),
		ruralIncomeRatio: (() => {
			const sorted = [...ruralRatio].sort((a, b) => a - b)
			const at = (q: number) =>
				sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))] ?? 0
			return { n: sorted.length, p01: at(0.01), p10: at(0.1), p50: at(0.5) }
		})(),
		zeroIncomeSettlements: Array.from(
			{ length: consumers.settlements },
			(_, i) => i,
		).filter((i) => second.income[i] <= 0).length,
		madeBreakdown: {
			first: madeBreakdown({ diagnostics, pass: first }),
			second: madeBreakdown({ diagnostics, pass: second }),
		},
		madeOutputShareAtValue: outputAtValue > 0 ? madeAtValue / outputAtValue : 0,
		marketTechLevel: quantiles(Array.from(input.marketTechLevel)),
		marketsAtArtilleryTech: Array.from(input.marketTechLevel).filter(
			(tl) => tl >= 3.692,
		).length,
		madeOutputShare: outputValue > 0 ? madeValue / outputValue : 0,
		potentialMadeShare: outputValue > 0 ? potentialMadeValue / outputValue : 0,
		allocationHeadroomShare:
			shippedValue > 0 ? second.headroomValue / shippedValue : 0,
		firstPassHeadroomShare:
			shippedValue > 0 ? first.headroomValue / shippedValue : 0,
		emptySlotShare: {
			first: slotShares({ diagnostics, pass: first }).emptyShareByTier,
			second: slotShares({ diagnostics, pass: second }).emptyShareByTier,
		},
		slotsChanged,
		diversity: {
			first: diversity({ diagnostics, pass: first }),
			second: diversity({ diagnostics, pass: second }),
		},
		artillery: {
			firstPassSlots: artilleryFirst,
			finalSlots: artillerySecond,
			militaryNeedsMet: needsMetByCategory.military,
		},
		luxuryMarkets: {
			withLocalLuxury: marketsWithLuxury,
			withLocalAndImportedLuxury: marketsWithLuxuryImports,
			shareWithImports:
				marketsWithLuxury > 0
					? marketsWithLuxuryImports / marketsWithLuxury
					: 0,
		},
		urbanRawShare: workforceTotal > 0 ? urbanRawWorkers / workforceTotal : 0,
		inputShortMarketGoods: inputShort,
		routes: mf.routeAmount.length,
		madeSlotCounts: madeCounts,
	}
}

describe("manufactures", () => {
	it("computes the start-year economy on the default world and writes stats", () => {
		mkdirSync(OUT_DIR, { recursive: true })
		for (const seed of SEEDS) {
			const world = GENERATE_WORLD.generateGenesisWorld({
				params: { seed, ...DEFAULT_WORLD_PARAMS, tideLock: null },
			})
			const mf = world.manufactures
			if (!mf || !world.markets) throw new Error("no manufactures")
			const timing = JSON.stringify(world.timings).match(
				/"manufactures","ms":([\d.]+)/,
			)
			const inputs = params(world)
			const started = performance.now()
			const again = MANUFACTURES.build(inputs)
			const rebuildMs = performance.now() - started
			const expected = MARKETS.assign({
				graph: inputs.provinces,
				urbanPopulation: inputs.urbanPopulation,
				provinceNation: inputs.sovereign,
			})
			const analysis = analyse({
				world,
				mf: again.manufactures,
				diagnostics: again.diagnostics,
				again: mf,
			})
			const stats = {
				seed,
				stageMs: timing ? Number(timing[1]) : null,
				rebuildMs,
				marketsMatchAssign: expected.every((v, i) => v === world.markets?.[i]),
				...analysis,
			}
			writeFileSync(`${OUT_DIR}/${seed}.json`, JSON.stringify(stats, null, 2))
			expect(stats.marketsMatchAssign).toBe(true)
			expect(stats.violations).toEqual(
				Object.fromEntries(
					Object.keys(stats.violations).map((key) => [key, 0]),
				),
			)
			expect(stats.worldTradeGap).toBeLessThan(1e-6)
			expect(stats.diversity.second.share).toBeGreaterThanOrEqual(0.75)
			expect(stats.stageMs ?? rebuildMs).toBeLessThan(500)
		}
	}, 900_000)
})
