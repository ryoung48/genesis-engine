import { DERIVE } from "@/model/history/sim/engine/derive"
import type {
	EconomyLookupParams,
	GoodsParams,
	InvalidateRealmParams,
	TerritoryParams,
	TravelDaysParams,
} from "@/model/history/sim/engine/economy/types"
import { FIELDS } from "@/model/history/sim/engine/fields"
import { STATE } from "@/model/history/sim/engine/state"
import type { RealmCacheEntry } from "@/model/history/sim/engine/state/types"
import { TECH_EFFECTS } from "@/model/history/sim/engine/tech-effects"
import { MATH } from "@/model/shared/math/core"
import { GOODS } from "@/model/society/economy/goods"

const DUCATS_PER_GRAM = 1 / 50_000

const OUTPUT_PER_HEAD = 300 * DUCATS_PER_GRAM

const STATE_MAINTENANCE_SHARE = 0.35

const DISTANCE_REFERENCE_DAYS = 30

const DISTANCE_COST = 0.15

const DISTANCE_EXPONENT = 0.7

const SAFE_TREASURY_YEARS = 2

// The settled provinces of a realm, in the same order as STATE.getNationProvinces.
function realmProvinces({ state, p }: EconomyLookupParams): number[] {
	const { childOffset, childList, desolate } = state
	const result = desolate[p] ? [] : [p]
	const stack = [p]
	while (stack.length > 0) {
		const current = stack.pop() as number
		for (let i = childOffset[current]; i < childOffset[current + 1]; i++) {
			const child = childList[i]
			if (!desolate[child]) result.push(child)
			stack.push(child)
		}
	}
	return result
}

// Output is population times a techLevel factor, which changes only at a
// census, so it is kept per province.
function refreshOutputFactors({ state, p }: EconomyLookupParams): void {
	const cache = state.provinceEconomyCache
	const techLevel = state.techLevelCurrent[p]
	if (cache.techLevel[p] !== techLevel) {
		cache.techLevel[p] = techLevel
		cache.techFactor[p] =
			OUTPUT_PER_HEAD * TECH_EFFECTS.productivity({ techLevel })
	}
}

function provinceOutput({ state, p }: EconomyLookupParams): number {
	refreshOutputFactors({ state, p })
	const cache = state.provinceEconomyCache
	return (
		(state.popRuralCurrent[p] + state.popUrbanCurrent[p]) *
		cache.techFactor[p] *
		cache.goodFactor[p]
	)
}

// Weights each province's output by the mean price of its goods, scaled so that the
// world's total output stays what population and techLevel alone give.
function refreshGoods({ state }: GoodsParams): void {
	const { goodShares, leaderLevel, provinceEconomyCache: cache } = state
	if (!goodShares) return
	const prices = GOODS.all.map((good) =>
		GOODS.price({ good: good.index, leaderLevel }),
	)
	const price = Float64Array.from({ length: state.P }, (_, p) =>
		prices.reduce(
			(sum, of, g) => sum + of * goodShares[p * prices.length + g],
			0,
		),
	)
	let output = 0
	let value = 0
	for (let p = 0; p < state.P; p++) {
		if (state.desolate[p] || price[p] <= 0) continue
		refreshOutputFactors({ state, p })
		const plain =
			(state.popRuralCurrent[p] + state.popUrbanCurrent[p]) *
			cache.techFactor[p]
		if (!(plain > 0)) continue
		output += plain
		value += plain * price[p]
	}
	if (value <= 0) return
	for (let p = 0; p < state.P; p++)
		if (price[p] > 0) cache.goodFactor[p] = (price[p] * output) / value
}

function travelDays({ state, capital, p }: TravelDaysParams): number {
	return TECH_EFFECTS.marchDays({
		distanceKm: STATE.provinceDistanceKm({ state, a: capital, b: p }),
		techLevel: state.techLevelCurrent[capital],
	})
}

function distanceMultiplier({ state, capital, p }: TravelDaysParams): number {
	const cache = state.provinceEconomyCache
	const mobility = TECH_EFFECTS.mobility({
		techLevel: state.techLevelCurrent[capital],
	})
	if (cache.capital[p] === capital && cache.mobility[p] === mobility)
		return cache.distanceMultiplier[p]
	const multiplier =
		1 +
		DISTANCE_COST *
			(travelDays({ state, capital, p }) / DISTANCE_REFERENCE_DAYS) **
				DISTANCE_EXPONENT
	cache.capital[p] = capital
	cache.mobility[p] = mobility
	cache.distanceMultiplier[p] = multiplier
	return multiplier
}

function realm({ state, p }: EconomyLookupParams): RealmCacheEntry {
	DERIVE.ensureHierarchyClean(state)
	const cached = state.realmCache.get(p)
	if (cached && cached.censusVersion === state.censusVersion) return cached
	const entry = territory({ state, p, provinces: realmProvinces({ state, p }) })
	state.realmCache.set(p, entry)
	return entry
}

function territory({ state, p, provinces }: TerritoryParams): RealmCacheEntry {
	const techLevel = state.techLevelCurrent[p]
	const collected = TECH_EFFECTS.extractionRate({ techLevel })
	const cache = state.provinceEconomyCache
	const { popRuralCurrent, popUrbanCurrent, techLevelCurrent } = state
	let output = 0
	let population = 0
	let manpower = 0
	let coastalManpower = 0
	let revenue = 0
	let stateMaintenance = 0
	for (let i = 0; i < provinces.length; i++) {
		const province = provinces[i]
		const provincePopulation =
			popRuralCurrent[province] + popUrbanCurrent[province]
		if (cache.techLevel[province] !== techLevelCurrent[province])
			refreshOutputFactors({ state, p: province })
		const provinceOut =
			provincePopulation *
			cache.techFactor[province] *
			cache.goodFactor[province]
		const provinceRevenue = provinceOut * collected
		output += provinceOut
		population += provincePopulation
		revenue += provinceRevenue
		const reach =
			cache.capital[province] === p
				? cache.distanceMultiplier[province]
				: distanceMultiplier({ state, capital: p, p: province })
		manpower += provincePopulation / reach
		if (state.provinceWaterBody[province] >= 0)
			coastalManpower += provincePopulation / reach
		stateMaintenance += provinceRevenue * STATE_MAINTENANCE_SHARE * reach
	}
	return {
		population,
		manpower,
		coastalManpower,
		censusVersion: state.censusVersion,
		techLevel,
		revenue,
		stateMaintenance,
		outputPerHead: population > 0 ? output / population / DUCATS_PER_GRAM : 0,
	}
}

function invalidate({ state, p }: EconomyLookupParams): void {
	let current = p
	while (current >= 0) {
		state.realmCache.delete(current)
		current = state.parentCurrent[current]
	}
}

function invalidateRealm({ state, provinces }: InvalidateRealmParams): void {
	for (const p of provinces) state.realmCache.delete(p)
}

function realmPopulation({ state, p }: EconomyLookupParams): number {
	return realm({ state, p }).population
}

function revenue({ state, p }: EconomyLookupParams): number {
	return realm({ state, p }).revenue
}

function realmTechLevel({ state, p }: EconomyLookupParams): number {
	return realm({ state, p }).techLevel
}

function stateMaintenance({ state, p }: EconomyLookupParams): number {
	return realm({ state, p }).stateMaintenance
}

function surplus({ state, p }: EconomyLookupParams): number {
	const entry = realm({ state, p })
	return revenue({ state, p }) - entry.stateMaintenance
}

function outputPerHead({ state, p }: EconomyLookupParams): number {
	return realm({ state, p }).outputPerHead
}

function treasurySafe({ state, p }: EconomyLookupParams): number {
	return SAFE_TREASURY_YEARS * Math.max(0, surplus({ state, p }))
}

function treasuryFill({ state, p }: EconomyLookupParams): number {
	const safe = treasurySafe({ state, p })
	if (safe <= 0) return 0
	return MATH.clamp({
		value: FIELDS.prov.treasury.get({ state, p }) / safe,
		lo: 0,
		hi: 1,
	})
}

function initEconomy({ state }: GoodsParams): void {
	refreshGoods({ state })
	for (let p = 0; p < state.P; p++) {
		if (state.desolate[p] || !STATE.isSovereign({ state, p })) continue
		FIELDS.prov.treasury.set({
			state,
			p,
			value: Math.max(0, surplus({ state, p })),
		})
		FIELDS.prov.revenue.set({ state, p, value: revenue({ state, p }) })
	}
}

export const ECONOMY = {
	realm,
	territory,
	invalidate,
	invalidateRealm,
	ducatsPerGram: DUCATS_PER_GRAM,
	provinceOutput,
	refreshGoods,
	realmPopulation,
	revenue,
	realmTechLevel,
	travelDays,
	distanceMultiplier,
	stateMaintenance,
	surplus,
	outputPerHead,
	treasurySafe,
	treasuryFill,
	initEconomy,
}
