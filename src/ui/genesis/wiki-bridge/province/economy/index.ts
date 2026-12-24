import { TEXT } from "@/model/shared/text"
import { GOODS } from "@/model/society/economy/goods"
import type { Good } from "@/model/society/economy/goods/types"
import { SETTLEMENT_TIER } from "@/model/society/economy/settlement-tier"
import { MARKET_DISPLAY } from "@/ui/genesis/shared/market-display"
import { rgbToCss } from "@/ui/genesis/shared/ui-format"
import type { ProvinceEconomyDescribeParams } from "@/ui/genesis/wiki-bridge/province/economy/types"
import type { ProvinceEconomyData } from "@/ui/wiki/province/types"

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

function describe({
	world,
	province,
	getProvinceName,
	onSelectProvince,
}: ProvinceEconomyDescribeParams): ProvinceEconomyData | null {
	if (!world || province === null) return null
	const good = GOODS.all[world.provinceGoods?.[province] ?? -1]
	if (!good) return null
	const tier = SETTLEMENT_TIER.index(world.urbanPopulation?.[province] ?? 0)
	const market = world.markets?.[province] ?? -1
	const materials = madeFrom(good)
	return {
		settlement:
			tier > 0 ? TEXT.titleCase(SETTLEMENT_TIER.name(tier)) : COUNTRYSIDE,
		good: {
			name: good.name,
			color: rgbToCss(good.color),
			title: materials ? `Made in town from ${materials}` : good.name,
			detail: materials ? `from ${materials}` : "",
		},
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
