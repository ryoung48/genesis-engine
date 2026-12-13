import { DEMAND } from "@/model/society/economy/demand"
import { GOODS } from "@/model/society/economy/goods"
import { PASS } from "@/model/society/economy/manufactures/pass"
import { SETTLEMENT_TRADE } from "@/model/society/economy/manufactures/settlement-trade"
import { TRADE_BALANCE } from "@/model/society/economy/manufactures/trade-balance"
import type {
	Manufactures,
	ManufacturesBuild,
	ManufacturesParams,
	ProvinceLocationsParams,
} from "@/model/society/economy/manufactures/types"
import { MARKETS } from "@/model/society/economy/markets"
import { PRODUCTION } from "@/model/society/economy/production"
import type { ProvinceLocationIndex } from "@/model/society/economy/production/types"
import { ROUTING } from "@/model/society/economy/routing"
import { SETTLEMENT_TIER } from "@/model/society/economy/settlement-tier"

const EMPTY_GOOD = 255

function provinceLocationOffsets(
	params: ProvinceLocationsParams,
): ProvinceLocationIndex {
	const { provinces, locations } = params
	const offset = new Int32Array(provinces.count + 1)
	for (let l = 0; l < locations.count; l++) {
		const p = locations.locationProvince[l]
		if (p >= 0) offset[p + 1]++
	}
	for (let p = 0; p < provinces.count; p++) offset[p + 1] += offset[p]
	const cursor = offset.slice(0, provinces.count)
	const list = new Int32Array(offset[provinces.count])
	for (let l = 0; l < locations.count; l++) {
		const p = locations.locationProvince[l]
		if (p >= 0) list[cursor[p]++] = l
	}
	return { offset, list }
}

function build(params: ManufacturesParams): ManufacturesBuild {
	const {
		provinces,
		locations,
		mesh,
		sovereign,
		urbanPopulation,
		settlementRegions,
		planetRadiusKm,
	} = params
	const G = GOODS.all.length
	const C = GOODS.categories.length
	const P = provinces.count
	const MAX_SLOTS = SETTLEMENT_TIER.maxSlots

	const provinceMarket = MARKETS.assign({
		graph: provinces,
		urbanPopulation,
		provinceNation: sovereign,
	})
	const links = MARKETS.links({
		provinceMarket,
		provinces,
		locations,
		mesh,
		settlementRegions,
		planetRadiusKm,
	})
	const M = links.centers.length
	const marketOfProvince = Int32Array.from(provinceMarket, (center) =>
		center >= 0 ? links.marketOfCenter[center] : -1,
	)
	const rawProduction = PRODUCTION.raw({
		provinces,
		locations,
		locationIndex: provinceLocationOffsets({ provinces, locations }),
		marketOfProvince,
		marketCount: M,
		linkOffset: links.linkOffset,
		linkList: links.linkList,
		urbanPopulation,
		ruralPopulation: params.ruralPopulation,
		techLevel: params.techLevel,
		material: params.material,
		settlementRegions,
	})
	const { input } = rawProduction
	const distances = ROUTING.distances({
		marketCount: M,
		linkOffset: links.linkOffset,
		linkList: links.linkList,
		linkDecimas: links.linkDecimas,
	})
	const sets = PRODUCTION.reachable({ input })
	const consumers = DEMAND.consumers({ input })
	const needUnits = DEMAND.needUnits({ consumers })
	const produced = new Uint8Array(G)
	for (let i = 0; i < M * G; i++)
		if (input.ruralRaw[i] > 0 || sets.candidate[i]) produced[i % G] = 1
	const valuePrice = Float64Array.from(
		{ length: M * G },
		(_, i) => GOODS.all[i % G].value,
	)
	const supply = Float64Array.from(
		input.ruralRaw,
		(value, i) => value + input.urbanRaw[i],
	)
	const capacity = PRODUCTION.madeCapacity({ input, sets })
	for (let i = 0; i < supply.length; i++) supply[i] += capacity[i]
	const firstReference = PRODUCTION.derived({
		input,
		sets,
		price: valuePrice,
		need: DEMAND.referenceNeed({
			consumers,
			needUnits,
			marketCount: M,
			marketTechLevel: input.marketTechLevel,
			produced,
			access: DEMAND.accessible({
				marketCount: M,
				production: supply,
				distance: distances.decimas,
				reachDecimas: distances.reachDecimas,
			}),
		}),
	})
	const first = PASS.run({
		input,
		distances,
		consumers,
		needUnits,
		slots: PRODUCTION.fillSlots({
			input,
			sets,
			price: valuePrice,
			reference: firstReference,
		}),
	})
	const exportDemand = PRODUCTION.exportDemand({
		marketCount: M,
		unmet: first.unmet,
		candidate: sets.candidate,
		distance: distances.decimas,
		reachDecimas: distances.reachDecimas,
	})
	const short = first.unmet.map((unmet, i) => unmet + exportDemand[i])
	const adjusted = PRODUCTION.adjustSlots({
		input,
		sets,
		price: first.price,
		previous: first.slots,
		glut: first.unsold,
		short,
	})
	const second = PASS.run({
		input,
		distances,
		consumers,
		needUnits,
		slots: adjusted.slots,
	})
	const met = DEMAND.met({
		consumers,
		assigned: second.assigned,
		needUnits,
		fill: second.needFill,
		provinceCount: P,
		marketCount: M,
	})
	const routes = ROUTING.routes({ log: second.log, distances })
	const flow = ROUTING.toLinks({
		routes,
		distances,
		goodCount: G,
		linkCount: links.linkList.length,
	})
	const f32 = (values: ArrayLike<number>) => Float32Array.from(values)

	const slotGood = new Uint8Array(P * MAX_SLOTS).fill(EMPTY_GOOD)
	const slotWorkers = new Float32Array(P * MAX_SLOTS)
	const slotOutput = new Float32Array(P * MAX_SLOTS)
	const slotRecipe = new Int8Array(P * MAX_SLOTS).fill(-1)
	const income = new Float32Array(P)
	const savings = new Float32Array(P)
	const ruralIncome = new Float32Array(P)
	const settlementNeedUnits = new Float32Array(P * C)
	const ruralNeedUnits = new Float32Array(P * C)
	const needDemand = new Float32Array(P * G)
	const ruralNeedDemand = new Float32Array(P * G)
	const { slots } = second
	for (let t = 0; t < input.settlementProvince.length; t++) {
		const p = input.settlementProvince[t]
		for (let s = 0; s < MAX_SLOTS; s++) {
			const g = slots.good[t * MAX_SLOTS + s]
			if (g < 0) continue
			slotGood[p * MAX_SLOTS + s] = g
			slotWorkers[p * MAX_SLOTS + s] = slots.workers[t * MAX_SLOTS + s]
			slotOutput[p * MAX_SLOTS + s] = slots.output[t * MAX_SLOTS + s]
			slotRecipe[p * MAX_SLOTS + s] = slots.recipe[t * MAX_SLOTS + s]
		}
	}
	for (let i = 0; i < consumers.count; i++) {
		const p = consumers.province[i]
		const urban = i < consumers.settlements
		const own = urban ? settlementNeedUnits : ruralNeedUnits
		const demand = urban ? needDemand : ruralNeedDemand
		if (urban) {
			income[p] = second.income[i]
			savings[p] = Math.max(
				0,
				second.income[i] - second.affordability.spending[i],
			)
		} else ruralIncome[p] = second.income[i]
		for (let c = 0; c < C; c++) {
			own[p * C + c] = needUnits[i * C + c]
			for (let g = 0; g < G; g++) {
				const amount = second.assigned[(i * C + c) * G + g]
				if (amount > 0) demand[p * G + g] += amount
			}
		}
	}

	const manufactures: Manufactures = {
		goodCount: G,
		marketCount: M,
		categoryCount: C,
		maxSlots: MAX_SLOTS,
		marketCenter: links.centers,
		marketOfProvince,
		linkOffset: links.linkOffset,
		linkList: links.linkList,
		linkDecimas: links.linkDecimas,
		price: f32(second.price),
		ruralRaw: f32(input.ruralRaw),
		urbanRaw: f32(input.urbanRaw),
		made: f32(second.made),
		imports: f32(second.imports),
		exports: f32(second.exports),
		unsold: f32(second.unsold),
		unmet: f32(second.unmet),
		inputFill: f32(second.inputFill),
		flow: f32(flow),
		routeOrigin: routes.origin,
		routeDestination: routes.destination,
		routeGood: routes.good,
		routeAmount: f32(routes.amount),
		routeHops: routes.hops,
		...TRADE_BALANCE.of({
			goodCount: G,
			marketCount: M,
			routes,
			price: second.price,
		}),
		need: f32(met.need),
		supplied: f32(met.supplied),
		tier: rawProduction.tier,
		slotGood,
		slotWorkers,
		slotOutput,
		slotRecipe,
		settlementLocation: rawProduction.settlementLocation,
		workforce: rawProduction.workforce,
		income,
		savings,
		needUnits: settlementNeedUnits,
		needDemand,
		needsMet: met.needsMet,
		needsMetOverall: met.needsMetOverall,
		ruralIncome,
		ruralNeedUnits,
		ruralNeedDemand,
		locationGood: rawProduction.locationGood,
		urbanRawWorkers: rawProduction.urbanRawWorkers,
		urbanRawOutput: rawProduction.urbanRawOutput,
		ruralRawOutput: rawProduction.ruralRawOutput,
		unservedRawOutput: rawProduction.unservedRawOutput,
	}
	return {
		manufactures,
		provinceMarket,
		diagnostics: {
			input,
			sets,
			distances,
			consumers,
			needUnits,
			firstReference,
			exportDemand,
			short,
			released: adjusted.released,
			added: adjusted.added,
			first,
			second,
		},
	}
}

export const MANUFACTURES = {
	build,
	settlementTrade: SETTLEMENT_TRADE.rows,
	settlementTradePartner: SETTLEMENT_TRADE.partner,
	provinceLocations: provinceLocationOffsets,
}
