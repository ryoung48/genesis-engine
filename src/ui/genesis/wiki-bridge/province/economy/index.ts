import { TEXT } from "@/model/shared/text"
import { GOODS } from "@/model/society/economy/goods"
import { MANUFACTURES } from "@/model/society/economy/manufactures"
import { SETTLEMENT_TRADE } from "@/model/society/economy/manufactures/settlement-trade"
import type { Manufactures } from "@/model/society/economy/manufactures/types"
import type { ProvinceLocationIndex } from "@/model/society/economy/production/types"
import { SETTLEMENT_TIER } from "@/model/society/economy/settlement-tier"
import { GOOD_PRICE } from "@/ui/genesis/shared/good-price"
import { MARKET_DISPLAY } from "@/ui/genesis/shared/market-display"
import { rgbToCss } from "@/ui/genesis/shared/ui-format"
import type {
	GoodChipParams,
	ProvinceEconomy,
	ProvinceEconomyDescribeParams,
	ProvinceEconomyHoverLine,
	ProvinceEconomyHoverParams,
	ProvinceEconomyParams,
	ProvinceGoodAmount,
	ProvinceLocationsLookupParams,
	ProvinceNeedShare,
	ProvinceNeeds,
	ProvinceNeedsParams,
	TopGoodsParams,
} from "@/ui/genesis/wiki-bridge/province/economy/types"
import type {
	ProvinceEconomyData,
	ProvinceEconomyGood,
	ProvinceEconomyMeter,
} from "@/ui/wiki/province/types"

const TOP_MAKES = 4
const TOP_TRADED = 3
const WEAKEST_NEEDS = 2
const COUNTRYSIDE = "Countryside"
const locationIndexCache = new WeakMap<Manufactures, ProvinceLocationIndex>()

function locationIndex({
	world,
	manufactures,
}: ProvinceLocationsLookupParams): ProvinceLocationIndex {
	let index = locationIndexCache.get(manufactures)
	if (!index) {
		index = MANUFACTURES.provinceLocations({
			provinces: { count: world.provinces?.count ?? 0 },
			locations: world.locations ?? {
				count: 0,
				locationProvince: new Int32Array(0),
			},
		})
		locationIndexCache.set(manufactures, index)
	}
	return index
}

function topGoods({ entries, limit }: TopGoodsParams): ProvinceGoodAmount[] {
	return entries
		.filter((entry) => entry.amount > 0)
		.sort((a, b) => b.value - a.value)
		.slice(0, limit)
}

function needsMet({
	manufactures: mf,
	province,
}: ProvinceNeedsParams): ProvinceNeeds {
	const C = mf.categoryCount
	const categories: ProvinceNeedShare[] = []
	for (let c = 0; c < C; c++) {
		const share = mf.needsMet[province * C + c]
		if (!Number.isNaN(share))
			categories.push({ category: GOODS.categories[c], share })
	}
	const overall = mf.needsMetOverall[province]
	return { overall: Number.isNaN(overall) ? null : overall, categories }
}

function summarize({
	world,
	province,
}: ProvinceEconomyParams): ProvinceEconomy | null {
	const mf = world?.manufactures
	if (!world || !mf || province === null) return null
	if (province < 0 || province >= mf.marketOfProvince.length) return null
	const market = mf.marketOfProvince[province]
	if (market < 0) return null
	const G = mf.goodCount
	const tier = mf.tier[province]
	const index = locationIndex({ world, manufactures: mf })
	const nets = SETTLEMENT_TRADE.nets({
		manufactures: mf,
		province,
		locationIndex: index,
	})
	const makes = topGoods({
		entries: Array.from({ length: G }, (_, good) => {
			const amount = nets.urbanProduced[good] + nets.ruralProduced[good]
			return { good, amount, value: amount * mf.price[market * G + good] }
		}),
		limit: TOP_MAKES,
	})
	const rows =
		tier >= 1
			? SETTLEMENT_TRADE.rows({
					manufactures: mf,
					province,
					locationIndex: index,
				})
			: []
	const traded = (amount: (row: (typeof rows)[number]) => number) =>
		topGoods({
			entries: rows.map((row) => ({
				good: row.good,
				amount: amount(row),
				value: amount(row) * mf.price[market * G + row.good],
			})),
			limit: TOP_TRADED,
		})
	return {
		market,
		prices: mf.price.subarray(market * G, (market + 1) * G),
		marketCenter: mf.marketCenter[market],
		tier,
		income: mf.income[province] + mf.ruralIncome[province],
		savings: mf.savings[province],
		needs: needsMet({ manufactures: mf, province }),
		makes,
		sells: traded((row) => row.exported),
		buys: traded((row) => row.imported),
	}
}

function settlementLabel(tier: number): string {
	return tier >= 1 ? TEXT.titleCase(SETTLEMENT_TIER.name(tier)) : COUNTRYSIDE
}

function percent(share: number): number {
	return Math.round(share * 100)
}

function goodChip({ good, price }: GoodChipParams): ProvinceEconomyGood {
	const spec = GOODS.all[good]
	const text = GOOD_PRICE.format({ good, price })
	return {
		key: spec.key,
		name: spec.name,
		color: rgbToCss(spec.color),
		price: text,
		title: `${spec.name}: ${text}`,
	}
}

function describe({
	world,
	province,
	getProvinceName,
	onSelectMarket,
}: ProvinceEconomyDescribeParams): ProvinceEconomyData | null {
	const economy = summarize({ world, province })
	if (!economy) return null
	const name = getProvinceName(economy.marketCenter)
	const meters: ProvinceEconomyMeter[] = economy.needs.categories.map(
		({ category, share }) => ({ label: category, percent: percent(share) }),
	)
	const flows = [
		{ label: "Makes", goods: economy.makes },
		{ label: "Sells", goods: economy.sells },
		{ label: "Buys", goods: economy.buys },
	]
		.filter(({ goods }) => goods.length > 0)
		.map(({ label, goods }) => ({
			label,
			goods: goods.map(({ good }) =>
				goodChip({
					good,
					price: economy.prices[good],
				}),
			),
		}))
	return {
		settlement: settlementLabel(economy.tier),
		market: {
			name,
			color: MARKET_DISPLAY.color(economy.marketCenter),
			title: `Market of ${name}`,
			onClick: () => onSelectMarket(economy.market),
		},
		stats: [
			{ label: "Income", value: GOOD_PRICE.ducats(economy.income) },
			...(economy.tier >= 1
				? [{ label: "Savings", value: GOOD_PRICE.ducats(economy.savings) }]
				: []),
		],
		needsMet:
			economy.needs.overall === null
				? null
				: { label: "Needs met", percent: percent(economy.needs.overall) },
		needs: meters,
		flows,
	}
}

function goodNames(goods: ProvinceGoodAmount[]): string {
	return goods.map(({ good }) => GOODS.all[good].name).join(", ")
}

function hover({
	world,
	province,
	mode,
	getProvinceName,
}: ProvinceEconomyHoverParams): ProvinceEconomyHoverLine[] {
	const economy = summarize({ world, province })
	if (!economy) return [{ label: "Market", value: "No market", color: null }]
	const lines: ProvinceEconomyHoverLine[] = [
		{ label: "Settlement", value: settlementLabel(economy.tier), color: null },
	]
	const goods: Array<[string, ProvinceGoodAmount[]]> =
		mode === "manufactures"
			? [["Makes", economy.makes]]
			: mode === "tradeBalance"
				? [
						["Sells", economy.sells],
						["Buys", economy.buys],
					]
				: []
	for (const [label, list] of goods)
		if (list.length > 0)
			lines.push({ label, value: goodNames(list), color: null })
	lines.push({
		label: "Market",
		value: getProvinceName(economy.marketCenter),
		color: MARKET_DISPLAY.color(economy.marketCenter),
	})
	const { overall, categories } = economy.needs
	if (mode !== "tradeBalance" && overall !== null)
		lines.push({
			label: "Needs met",
			value: `${percent(overall)}%`,
			color: null,
		})
	if (mode === "needsMet" && categories.length > 0)
		lines.push({
			label: "Weakest",
			value: [...categories]
				.sort((a, b) => a.share - b.share)
				.slice(0, WEAKEST_NEEDS)
				.map(({ category, share }) => `${category} ${percent(share)}%`)
				.join(" · "),
			color: null,
		})
	return lines
}

export const PROVINCE_ECONOMY = { describe, hover }
