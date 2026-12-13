import { GOODS } from "@/model/society/economy/goods"
import { MANUFACTURES } from "@/model/society/economy/manufactures"
import { GOOD_PRICE } from "@/ui/genesis/shared/good-price"
import type { GoodPriceParams } from "@/ui/genesis/shared/good-price/types"
import { MARKET_DISPLAY } from "@/ui/genesis/shared/market-display"
import { rgbToCss } from "@/ui/genesis/shared/ui-format"
import type {
	DescribeMarketParams,
	MarketContext,
	MarketContextParams,
	MarketData,
	MarketDataIndexParams,
	MarketHoverLine,
	MarketHoverParams,
	MarketIndexParams,
	MarketNeedsParams,
	MarketTradeTableParams,
	NeedShareParams,
	TopTradeGoodsParams,
	WikiValueCellParams,
} from "@/ui/genesis/wiki-bridge/market/types"
import type { MarketWikiData, MarketWikiNeed } from "@/ui/wiki/market/types"
import type { WikiTableCell, WikiTableData } from "@/ui/wiki/shared/types"

const EMPTY_GOOD = 255
const TOP_TRADE_ROWS = 5
const TOP_MADE_ROWS = 5
const TOP_HOVER_TRADE = 3

function valueCell({ text, sortValue }: WikiValueCellParams): WikiTableCell {
	return { text, sortValue, color: null, onClick: null }
}

function textCell(text: string): WikiTableCell {
	return valueCell({ text, sortValue: text })
}

function amountCell(amount: number): WikiTableCell {
	return valueCell({
		text: amount === 0 ? "—" : GOODS.formatAmount(amount),
		sortValue: amount,
	})
}

function goodCell(good: number): WikiTableCell {
	const spec = GOODS.all[good]
	return {
		text: spec.name,
		sortValue: spec.name,
		color: rgbToCss(spec.color),
		onClick: null,
	}
}

function priceCell(params: GoodPriceParams): WikiTableCell {
	return valueCell({
		text: GOOD_PRICE.format(params),
		sortValue: params.price / GOODS.all[params.good].value,
	})
}

function marketName({ context, index }: MarketDataIndexParams): string {
	return context.getProvinceName(context.manufactures.marketCenter[index])
}

function marketCell(params: MarketIndexParams): WikiTableCell {
	if (params.index < 0) return textCell("—")
	const name = marketName(params)
	return {
		text: name,
		sortValue: name,
		color: MARKET_DISPLAY.color(
			params.context.manufactures.marketCenter[params.index],
		),
		onClick: () => params.context.onSelectMarket(params.index),
	}
}

function topTradeGoods({
	manufactures,
	market,
	outward,
	limit,
}: TopTradeGoodsParams): number[] {
	const G = manufactures.goodCount
	const amounts = outward ? manufactures.exports : manufactures.imports
	return Array.from({ length: G }, (_, g) => g)
		.filter((g) => amounts[market * G + g] > 0)
		.sort(
			(a, b) =>
				amounts[market * G + b] * manufactures.price[market * G + b] -
				amounts[market * G + a] * manufactures.price[market * G + a],
		)
		.slice(0, limit)
}

function tradeTable({
	context,
	index: market,
	outward,
}: MarketTradeTableParams): WikiTableData {
	const { manufactures } = context
	const G = manufactures.goodCount
	const amounts = outward ? manufactures.exports : manufactures.imports
	const goods = topTradeGoods({
		manufactures,
		market,
		outward,
		limit: TOP_TRADE_ROWS,
	})
	return {
		columns: [
			{ id: "good", label: "Good", align: "start" },
			{ id: "price", label: "Price", align: "end" },
			{ id: "value", label: "Ducats", align: "end" },
			{
				id: "partner",
				label: outward ? "To" : "From",
				align: "start",
			},
		],
		rows: goods.map((g) => {
			const i = market * G + g
			return {
				id: String(g),
				cells: {
					good: goodCell(g),
					price: priceCell({ good: g, price: manufactures.price[i] }),
					value: amountCell(amounts[i] * manufactures.price[i]),
					partner: marketCell({
						context,
						index: MANUFACTURES.settlementTradePartner({
							manufactures,
							market,
							good: g,
							outward,
						}),
					}),
				},
			}
		}),
		defaultSort: { columnId: "value", direction: "desc" },
		empty: outward ? "Exports nothing" : "Imports nothing",
	}
}

function madeTable({
	context,
	index: market,
}: MarketIndexParams): WikiTableData {
	const { manufactures: mf } = context
	const G = mf.goodCount
	const goods = Array.from({ length: G }, (_, g) => g)
		.filter((g) => mf.made[market * G + g] > 0)
		.sort(
			(a, b) =>
				mf.made[market * G + b] * mf.price[market * G + b] -
				mf.made[market * G + a] * mf.price[market * G + a],
		)
		.slice(0, TOP_MADE_ROWS)
	return {
		columns: [
			{ id: "good", label: "Good", align: "start" },
			{ id: "price", label: "Price", align: "end" },
			{ id: "value", label: "Ducats", align: "end" },
		],
		rows: goods.map((g) => {
			const i = market * G + g
			return {
				id: String(g),
				cells: {
					good: goodCell(g),
					price: priceCell({ good: g, price: mf.price[i] }),
					value: amountCell(mf.made[i] * mf.price[i]),
				},
			}
		}),
		defaultSort: { columnId: "value", direction: "desc" },
		empty: "Makes nothing",
	}
}

function categoryShare({
	manufactures: mf,
	market,
	category,
}: NeedShareParams): { demand: number; met: number } {
	const i = market * mf.categoryCount + category
	return {
		demand: mf.need[i],
		met: Math.min(mf.supplied[i], mf.need[i]),
	}
}

function needShares(params: MarketNeedsParams): MarketWikiNeed[] {
	return GOODS.categories.map((label, category) => {
		const { demand, met } = categoryShare({ ...params, category })
		return { label, percent: demand > 0 ? (met / demand) * 100 : 100 }
	})
}

function overallNeedShare(params: MarketNeedsParams): number {
	let demand = 0
	let met = 0
	for (let c = 0; c < GOODS.categories.length; c++) {
		const share = categoryShare({ ...params, category: c })
		demand += share.demand
		met += share.met
	}
	return demand > 0 ? met / demand : 1
}

function madeGoodsText({
	context,
	index: province,
}: MarketDataIndexParams): string {
	const mf = context.manufactures
	const parts: string[] = []
	for (let s = province * mf.maxSlots; s < (province + 1) * mf.maxSlots; s++) {
		const g = mf.slotGood[s]
		if (g !== EMPTY_GOOD) parts.push(GOODS.all[g].name)
	}
	return parts.join(", ")
}

function marketContext(params: MarketContextParams): MarketContext | null {
	const { world } = params
	if (!world?.manufactures || !world.provinces) return null
	return {
		world,
		manufactures: world.manufactures,
		getProvinceName: params.getProvinceName,
		onSelectMarket: params.onSelectMarket,
		onSelectProvince: params.onSelectProvince,
	}
}

function describe(params: DescribeMarketParams): MarketWikiData | null {
	const context = marketContext(params)
	const { market } = params
	if (!context || market === null || market < 0) return null
	const mf = context.manufactures
	if (market >= mf.marketCount) return null
	const G = mf.goodCount
	const P = mf.marketOfProvince.length
	let provinces = 0
	let people = 0
	for (let p = 0; p < P; p++) {
		if (mf.marketOfProvince[p] !== market) continue
		provinces++
		people +=
			(context.world.urbanPopulation?.[p] ?? 0) +
			(context.world.population?.population[p] ?? 0)
	}
	const balance = mf.exportValue[market] - mf.importValue[market]
	let production = 0
	for (let g = 0; g < G; g++) {
		const i = market * G + g
		production += (mf.ruralRaw[i] + mf.urbanRaw[i] + mf.made[i]) * mf.price[i]
	}
	return {
		title: `Market of ${context.getProvinceName(mf.marketCenter[market])}`,
		color: MARKET_DISPLAY.color(mf.marketCenter[market]),
		planetTitle: params.planetName,
		onBack: params.onBack,
		stats: [
			{ label: "Provinces", value: provinces.toLocaleString() },
			{ label: "People", value: Math.round(people).toLocaleString() },
			{ label: "Production", value: GOOD_PRICE.ducats(production) },
			{
				label: "Trade balance",
				value: `${balance >= 0 ? "+" : "−"}${GOOD_PRICE.ducats(Math.abs(balance))}`,
			},
		],
		needs: needShares({ manufactures: mf, market }),
		exports: tradeTable({ context, index: market, outward: true }),
		imports: tradeTable({ context, index: market, outward: false }),
		made: madeTable({ context, index: market }),
	}
}

function hover(params: MarketHoverParams): MarketHoverLine[] {
	const { world, province } = params
	if (!world?.manufactures || !world.provinces || province === null) return []
	const context: MarketData = {
		world,
		manufactures: world.manufactures,
		getProvinceName: params.getProvinceName,
	}
	const mf = context.manufactures
	if (province < 0 || province >= mf.marketOfProvince.length) return []
	const market = mf.marketOfProvince[province]
	if (market < 0) return [{ label: "Market", value: "No market", color: null }]
	const needs = needShares({ manufactures: mf, market })
	const weakest = needs.reduce((a, b) => (b.percent < a.percent ? b : a))
	const lines: MarketHoverLine[] = [
		{
			label: "Market",
			value: marketName({ context, index: market }),
			color: MARKET_DISPLAY.color(mf.marketCenter[market]),
		},
		{
			label: "Needs met",
			value: `${Math.round(overallNeedShare({ manufactures: mf, market }) * 100)}%${weakest.percent < 99.5 ? ` · ${weakest.label} ${Math.round(weakest.percent)}%` : ""}`,
			color: null,
		},
	]
	if ((world.urbanPopulation?.[province] ?? 0) <= 0) return lines
	const made = madeGoodsText({ context, index: province })
	if (made) lines.push({ label: "Makes", value: made, color: null })
	return lines
}

function tradeHover(params: MarketHoverParams): MarketHoverLine[] {
	const { world, province } = params
	const mf = world?.manufactures
	if (!mf || province === null || province < 0) return []
	const market = mf.marketOfProvince[province]
	if (market === undefined || market < 0) return []
	const G = mf.goodCount
	return [true, false].flatMap((outward): MarketHoverLine[] => {
		const amounts = outward ? mf.exports : mf.imports
		const text = topTradeGoods({
			manufactures: mf,
			market,
			outward,
			limit: TOP_HOVER_TRADE,
		})
			.map((g) => {
				const i = market * G + g
				return `${GOODS.all[g].name} ${GOOD_PRICE.ducats(amounts[i] * mf.price[i])}`
			})
			.join(", ")
		return text
			? [{ label: outward ? "Exports" : "Imports", value: text, color: null }]
			: []
	})
}

export const MARKET_WIKI = { describe, hover, tradeHover }
