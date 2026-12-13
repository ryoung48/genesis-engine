import { DEMAND } from "@/model/society/economy/demand"
import { GOODS } from "@/model/society/economy/goods"
import type {
	PassParams,
	PassResult,
} from "@/model/society/economy/manufactures/pass/types"
import { PRICING } from "@/model/society/economy/pricing"
import { PRODUCTION } from "@/model/society/economy/production"
import { ROUTING } from "@/model/society/economy/routing"
import { SETTLEMENT_TIER } from "@/model/society/economy/settlement-tier"

const C = GOODS.categories.length
const FOOD = GOODS.categories.indexOf("food")
const MAX_SLOTS = SETTLEMENT_TIER.maxSlots

function baseValues(marketCount: number): Float64Array {
	const G = GOODS.all.length
	return Float64Array.from(
		{ length: marketCount * G },
		(_, i) => GOODS.all[i % G].value,
	)
}

function run(params: PassParams): PassResult {
	const { input, distances, consumers, needUnits, slots } = params
	const G = input.goodCount
	const M = input.marketCount
	const value = baseValues(M)
	const ingredientDemand = PRODUCTION.ingredientDemand({ input, slots })
	const planned = Float64Array.from(
		input.ruralRaw,
		(value, i) => value + input.urbanRaw[i],
	)
	for (let t = 0; t < input.settlementProvince.length; t++)
		for (let s = t * MAX_SLOTS; s < (t + 1) * MAX_SLOTS; s++)
			if (slots.good[s] >= 0)
				planned[input.settlementMarket[t] * G + slots.good[s]] +=
					slots.potential[s]
	const plannedProduced = new Uint8Array(G)
	for (let i = 0; i < M * G; i++) if (planned[i] > 0) plannedProduced[i % G] = 1
	const foodShares = DEMAND.shares({
		consumers,
		marketCount: M,
		access: DEMAND.accessible({
			marketCount: M,
			production: planned,
			distance: distances.decimas,
			reachDecimas: distances.reachDecimas,
		}),
		produced: plannedProduced,
		scope: "food",
		into: new Float64Array(consumers.count * C * G),
	})
	const foodNeed = new Float64Array(M * G)
	for (let i = 0; i < consumers.count; i++) {
		const base = (i * C + FOOD) * G
		const units = needUnits[i * C + FOOD]
		for (let g = 0; g < G; g++)
			if (foodShares[base + g] > 0)
				foodNeed[consumers.market[i] * G + g] +=
					(units * foodShares[base + g]) / GOODS.all[g].coverage[FOOD]
	}
	const made = new Float64Array(M * G)
	const used = new Float64Array(M * G)
	const production = new Float64Array(M * G)
	const inputFill = new Float64Array(M * G).fill(1)
	const imports = new Float64Array(M * G)
	const exports = new Float64Array(M * G)
	const log = ROUTING.newLog()
	const net = new Float64Array(M)
	let headroomValue = 0
	for (const g of GOODS.order) {
		if (GOODS.all[g].recipes.length > 0)
			PRODUCTION.capByInputs({
				input,
				slots,
				good: g,
				fill: inputFill,
				made,
				used,
			})
		for (let m = 0; m < M; m++) {
			const i = m * G + g
			production[i] = input.ruralRaw[i] + input.urbanRaw[i] + made[i]
			net[m] = Math.max(0, production[i] - foodNeed[i]) - ingredientDemand[i]
		}
		headroomValue +=
			GOODS.all[g].value *
			ROUTING.allocate({ good: g, net, distances, log, exports, imports })
		for (let m = 0; m < M; m++) {
			const i = m * G + g
			if (ingredientDemand[i] > 0)
				inputFill[i] = Math.min(
					1,
					Math.max(
						0,
						Math.max(0, production[i] - foodNeed[i]) + imports[i] - exports[i],
					) / ingredientDemand[i],
				)
		}
	}

	const produced = new Uint8Array(G)
	for (let i = 0; i < M * G; i++) if (production[i] > 0) produced[i % G] = 1
	const access = DEMAND.accessible({
		marketCount: M,
		production,
		distance: distances.decimas,
		reachDecimas: distances.reachDecimas,
	})
	const shares = DEMAND.shares({
		consumers,
		marketCount: M,
		access,
		produced,
		scope: "rest",
		into: foodShares,
	})
	const settlementIncome = PRODUCTION.income({ input, slots, price: value })
	const income = Float64Array.from([
		...settlementIncome,
		...PRODUCTION.ruralIncome({ input, price: value }),
	])
	const affordability = DEMAND.affordability({
		consumers,
		shares,
		needUnits,
		income,
		price: value,
	})
	const assigned = DEMAND.assign({
		consumers,
		shares,
		needUnits,
		factor: affordability.factor,
	})
	const needDemand = new Float64Array(M * G)
	for (let i = 0; i < consumers.count; i++) {
		const m = consumers.market[i]
		for (let c = 0; c < C; c++) {
			const base = (i * C + c) * G
			for (let g = 0; g < G; g++)
				if (assigned[base + g] > 0) needDemand[m * G + g] += assigned[base + g]
		}
	}

	for (let g = 0; g < G; g++) {
		for (let m = 0; m < M; m++) {
			const i = m * G + g
			net[m] = production[i] + imports[i] - exports[i] - used[i] - needDemand[i]
		}
		headroomValue +=
			GOODS.all[g].value *
			ROUTING.allocate({ good: g, net, distances, log, exports, imports })
	}

	const needFill = new Float64Array(M * G).fill(1)
	const demand = new Float64Array(M * G)
	const unmet = new Float64Array(M * G)
	const unsold = new Float64Array(M * G)
	const prices = new Float64Array(M * G)
	for (let i = 0; i < M * G; i++) {
		const supply = Math.max(0, production[i] + imports[i] - exports[i])
		const held = Math.max(0, supply - used[i])
		if (needDemand[i] > 0) needFill[i] = Math.min(1, held / needDemand[i])
		demand[i] = ingredientDemand[i] + needDemand[i]
		unmet[i] =
			needDemand[i] * (1 - needFill[i]) +
			ingredientDemand[i] * (1 - inputFill[i])
		unsold[i] = Math.max(0, held - needDemand[i] * needFill[i])
		prices[i] = PRICING.price({
			value: GOODS.all[i % G].value,
			demand: demand[i],
			supply,
		})
	}
	return {
		slots,
		made,
		production,
		ingredientDemand,
		used,
		inputFill,
		imports,
		exports,
		log,
		assigned,
		needDemand,
		needFill,
		affordability,
		income,
		price: prices,
		demand,
		unmet,
		unsold,
		headroomValue,
	}
}

export const PASS = { run }
