import { TEXT } from "@/model/shared/text"
import { GOODS } from "@/model/society/economy/goods"
import { SETTLEMENT_TIER } from "@/model/society/economy/settlement-tier"
import { TRADE_PROFILE } from "@/model/society/economy/trade-profile"
import type { ImportReason } from "@/model/society/economy/trade-profile/imports/types"
import type { ExportEntry } from "@/model/society/economy/trade-profile/types"
import { MARKET_DISPLAY } from "@/ui/genesis/shared/market-display"
import { rgbToCss } from "@/ui/genesis/shared/ui-format"
import type {
	GoodChipParams,
	PartnerNamesParams,
	ProvinceEconomy,
	ProvinceEconomyDescribeParams,
	ProvinceEconomyHoverLine,
	ProvinceEconomyHoverParams,
	ProvinceEconomyParams,
	ProvinceTradeGood,
} from "@/ui/genesis/wiki-bridge/province/economy/types"
import type {
	ProvinceEconomyData,
	ProvinceEconomyGood,
} from "@/ui/wiki/province/types"

const COUNTRYSIDE = "Countryside"
const HOVER_GOODS = 4
const PARTNER_NAMES = 2
const IMPORT_NOTES: Record<ImportReason, string> = {
	food: "food",
	need: "need",
	luxury: "luxury",
	ingredient: "craft input",
}

function summarize({
	world,
	province,
}: ProvinceEconomyParams): ProvinceEconomy | null {
	const profiles = world?.tradeProfiles
	if (!world || !profiles || province === null) return null
	if (province < 0 || province >= profiles.tier.length) return null
	const marketCenter = world.markets?.[province] ?? -1
	const exports = TRADE_PROFILE.exports({ profiles, province }).map(
		(entry: ExportEntry): ProvinceTradeGood => ({
			good: entry.good,
			partners: entry.buyers,
			inMarket: false,
			note: entry.source === "craft" ? "crafted" : "raw",
		}),
	)
	const imports = TRADE_PROFILE.imports({ profiles, province }).map(
		(entry): ProvinceTradeGood => ({
			good: entry.good,
			partners: [entry.partner],
			inMarket: entry.scope === "market",
			note: IMPORT_NOTES[entry.reason],
		}),
	)
	const crafts = TRADE_PROFILE.crafts({ profiles, province }).map(
		(good): ProvinceTradeGood => ({
			good,
			partners: [],
			inMarket: false,
			note: "made for local use",
		}),
	)
	return {
		tier: profiles.tier[province],
		marketCenter,
		exports,
		imports,
		crafts,
		industries: crafts.filter(({ good }) => GOODS.all[good].local),
	}
}

function settlementLabel(tier: number): string {
	return tier >= 1 ? TEXT.titleCase(SETTLEMENT_TIER.name(tier)) : COUNTRYSIDE
}

function partnerNames({ good, getProvinceName }: PartnerNamesParams): string {
	const names = good.partners.slice(0, PARTNER_NAMES).map(getProvinceName)
	const more = good.partners.length - names.length
	return more > 0 ? `${names.join(", ")} +${more}` : names.join(", ")
}

function goodChip({
	good,
	direction,
	getProvinceName,
}: GoodChipParams): ProvinceEconomyGood {
	const spec = GOODS.all[good.good]
	const partners = partnerNames({ good, getProvinceName })
	if (direction === "industry")
		return {
			key: spec.key,
			name: spec.name,
			color: rgbToCss(spec.color),
			detail: "",
			title: `${spec.name}: ${good.note}`,
		}
	const arrow = direction === "export" ? "→" : "←"
	const verb = direction === "export" ? "sold to" : "bought from"
	const all = good.partners.map(getProvinceName).join(", ")
	const scope = good.inMarket ? ", same market" : ""
	return {
		key: spec.key,
		name: spec.name,
		color: rgbToCss(spec.color),
		detail: partners ? `${arrow} ${partners}` : "",
		title: all
			? `${spec.name} (${good.note}): ${verb} ${all}${scope}`
			: `${spec.name} (${good.note}): no settlement buys it`,
	}
}

function describe({
	world,
	province,
	getProvinceName,
	onSelectProvince,
}: ProvinceEconomyDescribeParams): ProvinceEconomyData | null {
	const economy = summarize({ world, province })
	if (!economy) return null
	const name =
		economy.marketCenter >= 0 ? getProvinceName(economy.marketCenter) : null
	const flows = [
		{ label: "Exports", goods: economy.exports, direction: "export" as const },
		{ label: "Imports", goods: economy.imports, direction: "import" as const },
		{
			label: "Industries",
			goods: economy.industries,
			direction: "industry" as const,
		},
	]
		.filter(({ goods }) => goods.length > 0)
		.map(({ label, goods, direction }) => ({
			label,
			goods: goods.map((good) =>
				goodChip({ good, direction, getProvinceName }),
			),
		}))
	return {
		settlement: settlementLabel(economy.tier),
		market:
			name === null
				? null
				: {
						label: "Market",
						name,
						color: MARKET_DISPLAY.color(economy.marketCenter),
						title: `Market of ${name}`,
						onClick: () => onSelectProvince(economy.marketCenter),
					},
		stats: [],
		flows,
	}
}

function goodNames(goods: ProvinceTradeGood[]): string {
	const names = goods
		.slice(0, HOVER_GOODS)
		.map(({ good }) => GOODS.all[good].name)
	return goods.length > HOVER_GOODS
		? `${names.join(", ")} +${goods.length - HOVER_GOODS}`
		: names.join(", ")
}

function hover({
	world,
	province,
	mode,
	getProvinceName,
}: ProvinceEconomyHoverParams): ProvinceEconomyHoverLine[] {
	const economy = summarize({ world, province })
	if (!economy) return []
	const lines: ProvinceEconomyHoverLine[] = [
		{ label: "Settlement", value: settlementLabel(economy.tier), color: null },
	]
	const goods: Array<[string, ProvinceTradeGood[]]> =
		mode === "manufactures"
			? [["Crafts", economy.crafts]]
			: [
					["Exports", economy.exports],
					["Imports", economy.imports],
				]
	for (const [label, list] of goods)
		if (list.length > 0)
			lines.push({ label, value: goodNames(list), color: null })
	if (economy.marketCenter >= 0)
		lines.push({
			label: "Market",
			value: getProvinceName(economy.marketCenter),
			color: MARKET_DISPLAY.color(economy.marketCenter),
		})
	return lines
}

export const PROVINCE_ECONOMY = { describe, hover }
