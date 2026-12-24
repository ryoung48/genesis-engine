import { TEXT } from "@/model/shared/text"
import { GOODS } from "@/model/society/economy/goods"
import type { Good } from "@/model/society/economy/goods/types"
import { SETTLEMENT_TIER } from "@/model/society/economy/settlement-tier"
import { MARKET_DISPLAY } from "@/ui/genesis/shared/market-display"
import { rgbToCss } from "@/ui/genesis/shared/ui-format"
import type {
	ProvinceEconomyDescribeParams,
	ProvinceGoodsParams,
} from "@/ui/genesis/wiki-bridge/province/economy/types"
import type {
	ProvinceEconomyData,
	ProvinceEconomyGood,
} from "@/ui/wiki/province/types"

const COUNTRYSIDE = "Countryside"

function madeFrom(good: Good): string {
	return good.inputs
		.map((group) =>
			Array.from(group, (input) => GOODS.all[input].name.toLowerCase()).join(
				" or ",
			),
		)
		.join(", with ")
}

// Goods of the province's locations: crafts first, then by how many make them.
function goodsOf({
	world,
	province,
}: ProvinceGoodsParams): ProvinceEconomyGood[] {
	const { locationGoods, locations } = world
	if (!locationGoods || !locations) return []
	const counts = new Map<Good, number>()
	locations.locationProvince.forEach((owner, l) => {
		const good = owner === province ? GOODS.all[locationGoods[l]] : undefined
		if (good) counts.set(good, (counts.get(good) ?? 0) + 1)
	})
	return [...counts]
		.sort(
			([a, m], [b, n]) =>
				Number(b.inputs.length > 0) - Number(a.inputs.length > 0) || n - m,
		)
		.map(([good, count]) => {
			const materials = madeFrom(good)
			return {
				name: good.name,
				color: rgbToCss(good.color),
				title: materials ? `Made in town from ${materials}` : good.name,
				detail: materials
					? `from ${materials}`
					: count > 1
						? `in ${count} locations`
						: "",
			}
		})
}

function describe({
	world,
	province,
	getProvinceName,
	onSelectProvince,
}: ProvinceEconomyDescribeParams): ProvinceEconomyData | null {
	if (!world || province === null) return null
	const goods = goodsOf({ world, province })
	if (goods.length === 0) return null
	const tier = SETTLEMENT_TIER.index(world.urbanPopulation?.[province] ?? 0)
	const market = world.markets?.[province] ?? -1
	return {
		settlement:
			tier > 0 ? TEXT.titleCase(SETTLEMENT_TIER.name(tier)) : COUNTRYSIDE,
		goods,
		market:
			market < 0
				? null
				: {
						label: "Market",
						name: getProvinceName(market),
						color: MARKET_DISPLAY.color(market),
						title: `Market of ${getProvinceName(market)}`,
						onClick: () => onSelectProvince(market),
					},
	}
}

export const PROVINCE_ECONOMY = { describe }
