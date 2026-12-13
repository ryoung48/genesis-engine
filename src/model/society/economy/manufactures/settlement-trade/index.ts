import { GOODS } from "@/model/society/economy/goods"
import type {
	MarketNets,
	PartnerParams,
	ProvinceNets,
	SettlementTradeParams,
	SettlementTradeRow,
} from "@/model/society/economy/manufactures/settlement-trade/types"
import type { Manufactures } from "@/model/society/economy/manufactures/types"

const marketNetsCache = new WeakMap<Manufactures, MarketNets>()

function nets({
	manufactures,
	province,
	locationIndex,
}: SettlementTradeParams): ProvinceNets {
	const { goodCount: G, maxSlots, marketOfProvince } = manufactures
	const result: ProvinceNets = {
		urbanProduced: new Float64Array(G),
		urbanConsumed: new Float64Array(G),
		ruralProduced: new Float64Array(G),
		ruralConsumed: new Float64Array(G),
	}
	if (marketOfProvince[province] < 0) return result
	for (let s = province * maxSlots; s < (province + 1) * maxSlots; s++) {
		const g = manufactures.slotGood[s]
		if (g === 255) continue
		const output = manufactures.slotOutput[s]
		result.urbanProduced[g] += output
		const recipe = manufactures.slotRecipe[s]
		const inputs = GOODS.all[g].recipeInputs[recipe]
		GOODS.all[g].recipes[recipe].forEach((ingredient, k) => {
			result.urbanConsumed[ingredient] += output * inputs[k]
		})
	}
	for (
		let k = locationIndex.offset[province];
		k < locationIndex.offset[province + 1];
		k++
	) {
		const location = locationIndex.list[k]
		const g = manufactures.locationGood[location]
		if (g === 255) continue
		result.urbanProduced[g] += manufactures.urbanRawOutput[location]
		result.ruralProduced[g] += manufactures.ruralRawOutput[location]
	}
	for (let g = 0; g < G; g++) {
		result.urbanConsumed[g] += manufactures.needDemand[province * G + g]
		result.ruralConsumed[g] += manufactures.ruralNeedDemand[province * G + g]
	}
	return result
}

function marketNets({
	manufactures,
	locationIndex,
}: Omit<SettlementTradeParams, "province">): MarketNets {
	const cached = marketNetsCache.get(manufactures)
	if (cached) return cached
	const G = manufactures.goodCount
	const result: MarketNets = {
		sellers: new Float64Array(manufactures.marketCount * G),
		buyers: new Float64Array(manufactures.marketCount * G),
	}
	for (let p = 0; p < manufactures.marketOfProvince.length; p++) {
		const m = manufactures.marketOfProvince[p]
		if (m < 0) continue
		const province = nets({ manufactures, province: p, locationIndex })
		for (let g = 0; g < G; g++)
			for (const net of [
				province.urbanProduced[g] - province.urbanConsumed[g],
				province.ruralProduced[g] - province.ruralConsumed[g],
			]) {
				if (net > 0) result.sellers[m * G + g] += net
				else result.buyers[m * G + g] -= net
			}
	}
	marketNetsCache.set(manufactures, result)
	return result
}

function partner({
	manufactures,
	market,
	good,
	outward,
}: PartnerParams): number {
	const G = manufactures.goodCount
	let best = -1
	let bestFlow = 0
	for (
		let e = manufactures.linkOffset[market];
		e < manufactures.linkOffset[market + 1];
		e++
	) {
		const flow = manufactures.flow[e * G + good] * (outward ? 1 : -1)
		if (flow > bestFlow) {
			bestFlow = flow
			best = manufactures.linkList[e]
		}
	}
	return best
}

function rows(params: SettlementTradeParams): SettlementTradeRow[] {
	const { manufactures, province } = params
	const G = manufactures.goodCount
	const m = manufactures.marketOfProvince[province]
	if (m < 0) return []
	const { urbanProduced, urbanConsumed } = nets(params)
	const { sellers, buyers } = marketNets(params)
	const result: SettlementTradeRow[] = []
	for (let g = 0; g < G; g++) {
		const produced = urbanProduced[g]
		const consumed = urbanConsumed[g]
		if (produced <= 0 && consumed <= 0) continue
		const i = m * G + g
		const net = produced - consumed
		result.push({
			good: g,
			produced,
			consumed,
			net,
			exported:
				net > 0 && sellers[i] > 0
					? (manufactures.exports[i] * net) / sellers[i]
					: 0,
			exportPartner: partner({
				manufactures,
				market: m,
				good: g,
				outward: true,
			}),
			imported:
				net < 0 && buyers[i] > 0
					? (manufactures.imports[i] * -net) / buyers[i]
					: 0,
			importPartner: partner({
				manufactures,
				market: m,
				good: g,
				outward: false,
			}),
		})
	}
	return result
}

export const SETTLEMENT_TRADE = { nets, rows, partner }
