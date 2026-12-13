import { ECONOMY_TUNING } from "@/model/society/economy/economy-tuning"
import { GOODS } from "@/model/society/economy/goods"
import type {
	AdjustedSlots,
	AdjustSlotsParams,
	BestGoodParams,
	BestRecipe,
	BestRecipeParams,
	CapByInputsParams,
	DerivedParams,
	EconomyInput,
	ExportDemandParams,
	FillSlotsParams,
	IncomeParams,
	IngredientDemandParams,
	MadeCapacityParams,
	MarketTownsParams,
	RawOption,
	RawParams,
	RawProduction,
	ReachableParams,
	ReachSets,
	RuralIncomeParams,
	SetSlotParams,
	Slots,
	TownLocationParams,
	TownTables,
	TownTablesParams,
	UsableParams,
} from "@/model/society/economy/production/types"
import { PRODUCTIVITY } from "@/model/society/economy/productivity"
import { SETTLEMENT_TIER } from "@/model/society/economy/settlement-tier"

const EMPTY_GOOD = 255
const MAX_SLOTS = SETTLEMENT_TIER.maxSlots

function townLocation({
	province: p,
	settlementRegions,
	locations,
	locationIndex,
}: TownLocationParams): number {
	const { offset, list } = locationIndex
	const region = settlementRegions?.[p] ?? -1
	const located = region >= 0 ? locations.regionLocation[region] : -1
	if (located >= 0 && locations.locationProvince[located] === p) return located
	let best = -1
	for (let k = offset[p]; k < offset[p + 1]; k++)
		if (best < 0 || locations.size[list[k]] > locations.size[best])
			best = list[k]
	return best
}

function raw(params: RawParams): RawProduction {
	const {
		provinces,
		locations,
		locationIndex,
		marketOfProvince,
		marketCount: M,
		linkOffset,
		linkList,
		urbanPopulation,
		ruralPopulation,
		techLevel,
		material,
		settlementRegions,
	} = params
	const G = GOODS.all.length
	const P = provinces.count
	const L = locations.count
	const {
		peoplePerPoint,
		workforceShare,
		madeWorkforceShare,
		ruralValuePerPoint,
	} = ECONOMY_TUNING
	const { offset: locOffset, list: locList } = locationIndex
	const productivity = Float64Array.from(techLevel, (tl) => PRODUCTIVITY.of(tl))
	const marketTechLevel = new Float32Array(M)
	for (let p = 0; p < P; p++) {
		const m = marketOfProvince[p]
		if (m >= 0 && techLevel[p] > marketTechLevel[m])
			marketTechLevel[m] = techLevel[p]
	}

	const locationGood = new Uint8Array(L).fill(EMPTY_GOOD)
	const ruralRawOutput = new Float32Array(L)
	const unservedRawOutput = new Float32Array(G)
	const ruralRaw = new Float64Array(M * G)
	const ruralProvince: number[] = []
	const ruralMarket: number[] = []
	const ruralPoints: number[] = []
	const ruralProductivity: number[] = []
	const ruralTechLevel: number[] = []
	const ruralLocationOffset: number[] = [0]
	const ruralLocationGood: number[] = []
	const ruralLocationOutput: number[] = []
	for (let p = 0; p < P; p++) {
		if (provinces.desolate[p]) continue
		const points = ruralPopulation[p] / peoplePerPoint
		let sizeSum = 0
		for (let k = locOffset[p]; k < locOffset[p + 1]; k++) {
			const good = GOODS.byLabel[material[locList[k]]]
			if (good >= 0 && techLevel[p] >= GOODS.all[good].depositTechLevel)
				sizeSum += locations.size[locList[k]]
		}
		const m = marketOfProvince[p]
		let produces = false
		for (let k = locOffset[p]; k < locOffset[p + 1]; k++) {
			const l = locList[k]
			const g = GOODS.byLabel[material[l]]
			if (g < 0) continue
			locationGood[l] = g
			if (points <= 0 || sizeSum <= 0) continue
			if (techLevel[p] < GOODS.all[g].depositTechLevel) continue
			const output =
				(points *
					(locations.size[l] / sizeSum) *
					ruralValuePerPoint *
					productivity[p]) /
				GOODS.all[g].value
			ruralRawOutput[l] = output
			if (m < 0) {
				unservedRawOutput[g] += output
				continue
			}
			ruralRaw[m * G + g] += output
			ruralLocationGood.push(g)
			ruralLocationOutput.push(output)
			produces = true
		}
		if (!produces) continue
		ruralProvince.push(p)
		ruralMarket.push(m)
		ruralPoints.push(points)
		ruralProductivity.push(productivity[p])
		ruralTechLevel.push(techLevel[p])
		ruralLocationOffset.push(ruralLocationGood.length)
	}

	const tier = new Uint8Array(P)
	const workforce = new Float32Array(P)
	const settlementProvince: number[] = []
	const settlementLocation = new Int32Array(P).fill(-1)
	const rawOptions: RawOption[] = []
	const rawOptionOffset: number[] = [0]
	for (let p = 0; p < P; p++) {
		tier[p] = SETTLEMENT_TIER.index(urbanPopulation[p])
		if (
			provinces.desolate[p] ||
			urbanPopulation[p] <= 0 ||
			marketOfProvince[p] < 0
		)
			continue
		settlementProvince.push(p)
		settlementLocation[p] = townLocation({
			province: p,
			settlementRegions,
			locations,
			locationIndex,
		})
		for (let k = locOffset[p]; k < locOffset[p + 1]; k++) {
			const l = locList[k]
			const output = ruralRawOutput[l]
			if (output <= 0) continue
			const g = locationGood[l]
			rawOptions.push({
				good: g,
				location: l,
				capOutput: output,
				outputPerWorker:
					(ECONOMY_TUNING.urbanRawValuePerWorker * productivity[p]) /
					GOODS.all[g].value,
			})
		}
		rawOptionOffset.push(rawOptions.length)
	}
	const S = settlementProvince.length
	const settlementMarket = Int32Array.from(
		settlementProvince,
		(p) => marketOfProvince[p],
	)
	const settlementSlots = Uint8Array.from(settlementProvince, (p) =>
		SETTLEMENT_TIER.slots(tier[p]),
	)
	const settlementPoints = Float64Array.from(
		settlementProvince,
		(p) => urbanPopulation[p] / peoplePerPoint,
	)
	const settlementCoastal = Uint8Array.from(settlementProvince, (p) =>
		provinces.waterAccess[p] === 2 ? 1 : 0,
	)
	const settlementMadeWorkers = new Float64Array(S)
	const urbanRaw = new Float64Array(M * G)
	const rawOutput = new Float64Array(rawOptions.length)
	const urbanRawWorkers = new Float32Array(L)
	const urbanRawOutput = new Float32Array(L)
	for (let t = 0; t < S; t++) {
		const p = settlementProvince[t]
		const total = settlementPoints[t] * workforceShare
		workforce[p] = total
		if (settlementSlots[t] > 0)
			settlementMadeWorkers[t] = total * madeWorkforceShare
		const rawWorkforce = total - settlementMadeWorkers[t]
		let capacity = 0
		for (let k = rawOptionOffset[t]; k < rawOptionOffset[t + 1]; k++)
			capacity += rawOptions[k].capOutput
		if (capacity <= 0) continue
		for (let k = rawOptionOffset[t]; k < rawOptionOffset[t + 1]; k++) {
			const option = rawOptions[k]
			const workers = (rawWorkforce * option.capOutput) / capacity
			const output = Math.min(
				option.capOutput,
				workers * option.outputPerWorker,
			)
			rawOutput[k] = output
			urbanRaw[settlementMarket[t] * G + option.good] += output
			urbanRawWorkers[option.location] = workers
			urbanRawOutput[option.location] = output
		}
	}

	const marketSettlementOffset = new Int32Array(M + 1)
	for (let t = 0; t < S; t++) marketSettlementOffset[settlementMarket[t] + 1]++
	for (let m = 0; m < M; m++)
		marketSettlementOffset[m + 1] += marketSettlementOffset[m]
	const cursor = marketSettlementOffset.slice(0, M)
	const marketSettlementList = new Int32Array(S)
	for (let t = 0; t < S; t++)
		marketSettlementList[cursor[settlementMarket[t]]++] = t
	const marketCoastal = new Uint8Array(M)
	for (let t = 0; t < S; t++)
		if (settlementSlots[t] > 0 && settlementCoastal[t])
			marketCoastal[settlementMarket[t]] = 1

	const input: EconomyInput = {
		goodCount: G,
		marketCount: M,
		linkOffset,
		linkList,
		marketTechLevel,
		marketCoastal,
		marketSettlementOffset,
		marketSettlementList,
		settlementProvince: Int32Array.from(settlementProvince),
		settlementMarket,
		settlementSlots,
		settlementMadeWorkers,
		settlementPoints,
		settlementTechLevel: Float32Array.from(
			settlementProvince,
			(p) => techLevel[p],
		),
		settlementProductivity: Float64Array.from(
			settlementProvince,
			(p) => productivity[p],
		),
		settlementCoastal,
		rawOptionOffset: Int32Array.from(rawOptionOffset),
		rawOptions,
		rawOutput,
		ruralProvince: Int32Array.from(ruralProvince),
		ruralMarket: Int32Array.from(ruralMarket),
		ruralPoints: Float64Array.from(ruralPoints),
		ruralProductivity: Float64Array.from(ruralProductivity),
		ruralTechLevel: Float32Array.from(ruralTechLevel),
		ruralLocationOffset: Int32Array.from(ruralLocationOffset),
		ruralLocationGood: Int32Array.from(ruralLocationGood),
		ruralLocationOutput: Float64Array.from(ruralLocationOutput),
		ruralRaw,
		urbanRaw,
	}
	return {
		input,
		locationGood,
		ruralRawOutput,
		unservedRawOutput,
		urbanRawWorkers,
		urbanRawOutput,
		tier,
		settlementLocation,
		workforce,
	}
}

function usableRecipes({
	good,
	ready,
	techLevel,
	coastal,
}: UsableParams): number[] {
	const spec = GOODS.all[good]
	if (spec.recipes.length === 0) return []
	if (spec.minTechLevel > techLevel || (spec.coastal && !coastal)) return []
	const usable: number[] = []
	for (let r = 0; r < spec.recipes.length; r++)
		if (
			spec.recipeTechLevel[r] <= techLevel &&
			spec.recipes[r].every(
				(ingredient) =>
					ready[ingredient] && GOODS.all[ingredient].minTechLevel <= techLevel,
			)
		)
			usable.push(r)
	return usable
}

function bestRecipe(params: BestRecipeParams): BestRecipe {
	const { good, price, base } = params
	const spec = GOODS.all[good]
	let best = -1
	let bestCost = Number.POSITIVE_INFINITY
	for (const recipe of usableRecipes(params)) {
		const inputs = spec.recipeInputs[recipe]
		let cost = 0
		spec.recipes[recipe].forEach((ingredient, k) => {
			cost += inputs[k] * price[base + ingredient]
		})
		if (cost < bestCost) {
			bestCost = cost
			best = recipe
		}
	}
	return { recipe: best, cost: bestCost }
}

function reachable({ input }: ReachableParams): ReachSets {
	const { goodCount: G, marketCount: M, linkOffset, linkList } = input
	const reach = new Uint8Array(M * G)
	const candidate = new Uint8Array(M * G)
	const hasSlots = new Uint8Array(M)
	for (let t = 0; t < input.settlementSlots.length; t++)
		if (input.settlementSlots[t] > 0) hasSlots[input.settlementMarket[t]] = 1
	for (const g of GOODS.order) {
		if (GOODS.all[g].recipes.length === 0) {
			for (let m = 0; m < M; m++) {
				if (input.ruralRaw[m * G + g] <= 0 && input.urbanRaw[m * G + g] <= 0)
					continue
				reach[m * G + g] = 1
				for (let e = linkOffset[m]; e < linkOffset[m + 1]; e++)
					reach[linkList[e] * G + g] = 1
			}
			continue
		}
		for (let m = 0; m < M; m++) {
			if (!hasSlots[m]) continue
			if (
				usableRecipes({
					good: g,
					ready: reach.subarray(m * G, (m + 1) * G),
					techLevel: input.marketTechLevel[m],
					coastal: input.marketCoastal[m] === 1,
				}).length > 0
			)
				candidate[m * G + g] = 1
		}
		for (let m = 0; m < M; m++) {
			if (!candidate[m * G + g]) continue
			reach[m * G + g] = 1
			for (let e = linkOffset[m]; e < linkOffset[m + 1]; e++)
				reach[linkList[e] * G + g] = 1
		}
	}
	return { reach, candidate }
}

function grossValuePerWorker(): number {
	return (
		ECONOMY_TUNING.urbanValuePerWorker / (1 - ECONOMY_TUNING.materialsShare)
	)
}

function madeCapacity({ input, sets }: MadeCapacityParams): Float64Array {
	const G = input.goodCount
	const capacity = new Float64Array(input.marketCount * G)
	const gross = grossValuePerWorker()
	for (let t = 0; t < input.settlementProvince.length; t++) {
		if (input.settlementSlots[t] <= 0) continue
		const m = input.settlementMarket[t]
		const candidates: number[] = []
		for (let g = 0; g < G; g++)
			if (GOODS.all[g].recipes.length > 0 && sets.candidate[m * G + g])
				candidates.push(g)
		if (candidates.length === 0) continue
		const value =
			(input.settlementMadeWorkers[t] *
				gross *
				input.settlementProductivity[t]) /
			candidates.length
		for (const g of candidates)
			capacity[m * G + g] += value / GOODS.all[g].value
	}
	return capacity
}

function newSlots(count: number): Slots {
	return {
		good: new Int32Array(count * MAX_SLOTS).fill(-1),
		recipe: new Int32Array(count * MAX_SLOTS).fill(-1),
		workers: new Float64Array(count * MAX_SLOTS),
		potential: new Float64Array(count * MAX_SLOTS),
		output: new Float64Array(count * MAX_SLOTS),
	}
}

function townTables({
	input,
	town: t,
	sets,
	price,
}: TownTablesParams): TownTables {
	const G = input.goodCount
	const m = input.settlementMarket[t]
	const gross = grossValuePerWorker()
	const tables: TownTables = {
		recipe: new Int32Array(G).fill(-1),
		margin: new Float64Array(G),
		perWorker: new Float64Array(G),
	}
	const ready = sets.reach.subarray(m * G, (m + 1) * G)
	for (let g = 0; g < G; g++) {
		if (!sets.candidate[m * G + g]) continue
		const { recipe, cost } = bestRecipe({
			good: g,
			ready,
			techLevel: input.settlementTechLevel[t],
			coastal: input.settlementCoastal[t] === 1,
			price,
			base: m * G,
		})
		if (recipe < 0) continue
		const perWorker =
			(gross * input.settlementProductivity[t]) / GOODS.all[g].value
		tables.recipe[g] = recipe
		tables.perWorker[g] = perWorker
		tables.margin[g] = perWorker * (price[m * G + g] - cost)
	}
	return tables
}

function bestGood({
	table,
	demand,
	planned,
	owned,
	offset,
}: BestGoodParams): number {
	const G = owned.length
	let best = -1
	let bestScore = 0
	for (let g = 0; g < G; g++) {
		if (table.recipe[g] < 0 || owned[g]) continue
		const wanted = demand[offset + g]
		if (wanted <= 0 || table.margin[g] <= 0) continue
		const score = table.margin[g] * Math.max(0, 1 - planned[g] / wanted)
		if (score > bestScore) {
			bestScore = score
			best = g
		}
	}
	return best
}

function marketTowns({ input, market: m }: MarketTownsParams): number[] {
	const towns: number[] = []
	for (
		let k = input.marketSettlementOffset[m];
		k < input.marketSettlementOffset[m + 1];
		k++
	) {
		const t = input.marketSettlementList[k]
		if (input.settlementSlots[t] > 0) towns.push(t)
	}
	return towns
}

function setSlot({ slots, slot, good, recipe, workers, table }: SetSlotParams) {
	const potential = workers * table.perWorker[good]
	slots.good[slot] = good
	slots.recipe[slot] = recipe
	slots.workers[slot] = workers
	slots.potential[slot] = potential
	slots.output[slot] = potential
	return potential
}

function fillSlots({ input, sets, price, reference }: FillSlotsParams): Slots {
	const G = input.goodCount
	const slots = newSlots(input.settlementProvince.length)
	for (let m = 0; m < input.marketCount; m++) {
		const towns = marketTowns({ input, market: m })
		if (towns.length === 0) continue
		const tables = towns.map((t) => townTables({ input, town: t, sets, price }))
		const owned = towns.map(() => new Uint8Array(G))
		const planned = new Float64Array(G)
		for (let s = 0; s < MAX_SLOTS; s++)
			towns.forEach((t, i) => {
				if (s >= input.settlementSlots[t]) return
				const best = bestGood({
					table: tables[i],
					demand: reference,
					planned,
					owned: owned[i],
					offset: m * G,
				})
				if (best < 0) return
				owned[i][best] = 1
				planned[best] += setSlot({
					slots,
					slot: t * MAX_SLOTS + s,
					good: best,
					recipe: tables[i].recipe[best],
					workers: input.settlementMadeWorkers[t] / input.settlementSlots[t],
					table: tables[i],
				})
			})
	}
	return slots
}

function adjustSlots({
	input,
	sets,
	price,
	previous,
	glut,
	short,
}: AdjustSlotsParams): AdjustedSlots {
	const G = input.goodCount
	const slots = newSlots(input.settlementProvince.length)
	slots.good.set(previous.good)
	slots.recipe.set(previous.recipe)
	slots.workers.set(previous.workers)
	slots.potential.set(previous.potential)
	slots.output.set(previous.potential)
	const released = new Int32Array(G)
	const added = new Int32Array(G)
	for (let m = 0; m < input.marketCount; m++) {
		const towns = marketTowns({ input, market: m })
		if (towns.length === 0) continue
		const tables = towns.map((t) => townTables({ input, town: t, sets, price }))
		const owned = towns.map(() => new Uint8Array(G))
		const open = new Set<number>()
		const held: Record<number, number[]> = {}
		towns.forEach((t, i) => {
			for (let s = 0; s < input.settlementSlots[t]; s++) {
				const slot = t * MAX_SLOTS + s
				const g = slots.good[slot]
				if (g < 0) {
					open.add(slot)
					continue
				}
				owned[i][g] = 1
				const recipe = tables[i].recipe[g]
				if (recipe >= 0) slots.recipe[slot] = recipe
				;(held[g] ??= []).push(slot)
			}
		})
		const townOf = new Map(towns.map((t, i) => [t, i]))
		const originals = new Map<number, number>()
		for (const key of Object.keys(held)) {
			const g = Number(key)
			let left = glut[m * G + g]
			if (left <= 0) continue
			const margin = (slot: number) => {
				const table = tables[townOf.get(Math.floor(slot / MAX_SLOTS)) ?? 0]
				return table.margin[g]
			}
			const candidates = held[g].sort((a, b) => margin(a) - margin(b))
			for (const slot of candidates) {
				if (slots.potential[slot] > left) continue
				left -= slots.potential[slot]
				originals.set(slot, g)
				open.add(slot)
				released[g]++
				slots.good[slot] = -1
			}
		}
		const addedPotential = new Float64Array(G)
		for (let s = 0; s < MAX_SLOTS; s++)
			towns.forEach((t, i) => {
				const slot = t * MAX_SLOTS + s
				if (!open.has(slot)) return
				const best = bestGood({
					table: tables[i],
					demand: short,
					planned: addedPotential,
					owned: owned[i],
					offset: m * G,
				})
				const back = originals.get(slot)
				if (best < 0) {
					if (back === undefined) return
					slots.good[slot] = back
					slots.potential[slot] = previous.potential[slot]
					slots.workers[slot] = previous.workers[slot]
					slots.recipe[slot] = previous.recipe[slot]
					slots.output[slot] = previous.potential[slot]
					released[back]--
					return
				}
				owned[i][best] = 1
				addedPotential[best] += setSlot({
					slots,
					slot,
					good: best,
					recipe: tables[i].recipe[best],
					workers: input.settlementMadeWorkers[t] / input.settlementSlots[t],
					table: tables[i],
				})
				added[best]++
			})
	}
	return { slots, released, added }
}

function derived({ input, sets, price, need }: DerivedParams): Float64Array {
	const G = input.goodCount
	const demand = Float64Array.from(need)
	for (let h = GOODS.order.length - 1; h >= 0; h--) {
		const g = GOODS.order[h]
		const spec = GOODS.all[g]
		if (spec.recipes.length === 0) continue
		for (let m = 0; m < input.marketCount; m++) {
			const wanted = demand[m * G + g]
			if (wanted <= 0 || !sets.candidate[m * G + g]) continue
			const { recipe } = bestRecipe({
				good: g,
				ready: sets.reach.subarray(m * G, (m + 1) * G),
				techLevel: input.marketTechLevel[m],
				coastal: input.marketCoastal[m] === 1,
				price,
				base: m * G,
			})
			if (recipe < 0) continue
			const inputs = spec.recipeInputs[recipe]
			spec.recipes[recipe].forEach((ingredient, k) => {
				demand[m * G + ingredient] += wanted * inputs[k]
			})
		}
	}
	return demand
}

function ingredientDemand({
	input,
	slots,
}: IngredientDemandParams): Float64Array {
	const G = input.goodCount
	const demand = new Float64Array(input.marketCount * G)
	for (let t = 0; t < input.settlementProvince.length; t++) {
		const m = input.settlementMarket[t]
		for (let s = t * MAX_SLOTS; s < (t + 1) * MAX_SLOTS; s++) {
			const g = slots.good[s]
			if (g < 0) continue
			const inputs = GOODS.all[g].recipeInputs[slots.recipe[s]]
			GOODS.all[g].recipes[slots.recipe[s]].forEach((ingredient, k) => {
				demand[m * G + ingredient] += slots.potential[s] * inputs[k]
			})
		}
	}
	return demand
}

function capByInputs({
	input,
	slots,
	good,
	fill,
	made,
	used,
}: CapByInputsParams): void {
	const G = input.goodCount
	const spec = GOODS.all[good]
	for (let t = 0; t < input.settlementProvince.length; t++) {
		const m = input.settlementMarket[t]
		for (let s = t * MAX_SLOTS; s < (t + 1) * MAX_SLOTS; s++) {
			if (slots.good[s] !== good) continue
			const recipe = slots.recipe[s]
			let factor = 1
			for (const ingredient of spec.recipes[recipe])
				factor = Math.min(factor, fill[m * G + ingredient])
			const output = slots.potential[s] * factor
			slots.output[s] = output
			made[m * G + good] += output
			const inputs = spec.recipeInputs[recipe]
			spec.recipes[recipe].forEach((ingredient, k) => {
				used[m * G + ingredient] += output * inputs[k]
			})
		}
	}
}

function income({ input, slots, price }: IncomeParams): Float64Array {
	const G = input.goodCount
	const result = new Float64Array(input.settlementProvince.length)
	for (let t = 0; t < result.length; t++) {
		const m = input.settlementMarket[t]
		let value = 0
		for (
			let k = input.rawOptionOffset[t];
			k < input.rawOptionOffset[t + 1];
			k++
		)
			value += input.rawOutput[k] * price[m * G + input.rawOptions[k].good]
		for (let s = t * MAX_SLOTS; s < (t + 1) * MAX_SLOTS; s++) {
			const g = slots.good[s]
			if (g < 0) continue
			value += slots.output[s] * price[m * G + g]
			const inputs = GOODS.all[g].recipeInputs[slots.recipe[s]]
			GOODS.all[g].recipes[slots.recipe[s]].forEach((ingredient, k) => {
				value -= slots.output[s] * inputs[k] * price[m * G + ingredient]
			})
		}
		result[t] = Math.max(0, value)
	}
	return result
}

function ruralIncome({ input, price }: RuralIncomeParams): Float64Array {
	const G = input.goodCount
	const result = new Float64Array(input.ruralProvince.length)
	for (let r = 0; r < result.length; r++) {
		const m = input.ruralMarket[r]
		for (
			let k = input.ruralLocationOffset[r];
			k < input.ruralLocationOffset[r + 1];
			k++
		)
			result[r] +=
				input.ruralLocationOutput[k] * price[m * G + input.ruralLocationGood[k]]
	}
	return result
}

function exportDemand({
	marketCount: M,
	unmet,
	candidate,
	distance,
	reachDecimas,
}: ExportDemandParams): Float64Array {
	const G = GOODS.all.length
	const { distanceElasticity } = ECONOMY_TUNING
	const demand = new Float64Array(M * G)
	const weights = new Float64Array(M)
	for (let g = 0; g < G; g++) {
		const spec = GOODS.all[g]
		if (spec.recipes.length === 0) continue
		for (let n = 0; n < M; n++) {
			const wanted = unmet[n * G + g]
			if (wanted <= 0) continue
			let total = 0
			for (let m = 0; m < M; m++) {
				weights[m] = 0
				if (m === n || !candidate[m * G + g]) continue
				const decimas = distance[m * M + n]
				if (decimas > reachDecimas[g]) continue
				weights[m] =
					(1 + (spec.carriage * decimas) / spec.value) ** -distanceElasticity
				total += weights[m]
			}
			if (total <= 0) continue
			for (let m = 0; m < M; m++)
				if (weights[m] > 0) demand[m * G + g] += (wanted * weights[m]) / total
		}
	}
	return demand
}

export const PRODUCTION = {
	raw,
	reachable,
	fillSlots,
	adjustSlots,
	derived,
	ingredientDemand,
	capByInputs,
	madeCapacity,
	income,
	ruralIncome,
	exportDemand,
}
