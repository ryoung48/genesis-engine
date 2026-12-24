import type {
	Good,
	GoodSpec,
	PriceParams,
	TradedParams,
} from "@/model/society/economy/goods/types"
import { TRADE_GOODS_TABLE } from "@/model/society/infrastructure/trade/trade-goods-table"

const FOREVER = Number.POSITIVE_INFINITY
const DEFAULTS: Pick<
	GoodSpec,
	"maxTechLevel" | "labels" | "fallbackLabels" | "ores" | "systems" | "inputs"
> = {
	maxTechLevel: FOREVER,
	labels: [],
	fallbackLabels: [],
	ores: [],
	systems: [],
	inputs: [],
}

// Prices are Europa Universalis IV base prices and its dated price events. A
// good EU4 lacks takes its Victoria 3 base price × 0.075, the mean EU4 to
// Victoria 3 ratio over the 14 goods both games price. A good neither prices
// takes its partner's price × the ratio of their Europa Universalis V prices.
// Every price, its source
// and the design values among them are listed in docs/terrestrial/economy/goods.md.
const RAW: readonly GoodSpec[] = [
	{
		...DEFAULTS,
		key: "grain",
		name: "Grain",
		hex: "#8f8b2e",
		prices: [[0, 2.5]],
		minTechLevel: 0.625,
		labels: ["grain", "legumes", "fruit"],
	},
	{
		...DEFAULTS,
		key: "livestock",
		name: "Livestock",
		hex: "#7a6a3f",
		prices: [
			[0, 2],
			[4.667, 2.7],
		],
		minTechLevel: 0.625,
		labels: ["livestock", "horses"],
	},
	{
		...DEFAULTS,
		key: "fish",
		name: "Fish",
		hex: "#1f6a99",
		prices: [[0, 2.5]],
		minTechLevel: 0,
		labels: ["fish"],
	},
	{
		...DEFAULTS,
		key: "furs",
		name: "Furs",
		hex: "#8b7055",
		prices: [
			[0, 2],
			[4.333, 2.7],
		],
		minTechLevel: 0,
		labels: ["fur"],
	},
	{
		...DEFAULTS,
		key: "game",
		name: "Game",
		hex: "#2f7d1e",
		prices: [[0, 1]],
		minTechLevel: 0,
		fallbackLabels: ["wild_game"],
	},
	{
		...DEFAULTS,
		key: "timber",
		name: "Timber",
		hex: "#b58a5e",
		prices: [[0, 2]],
		minTechLevel: 0,
		labels: ["lumber", "honey"],
	},
	{
		...DEFAULTS,
		key: "stone",
		name: "Stone",
		hex: "#7d7a8c",
		prices: [[0, 2]],
		minTechLevel: 0,
		fallbackLabels: ["stone", "marble", "clay", "sand"],
	},
	{
		...DEFAULTS,
		key: "salt",
		name: "Salt",
		hex: "#5a8fc4",
		prices: [[0, 3]],
		minTechLevel: 0,
		labels: ["salt"],
		ores: ["salt"],
	},
	{
		...DEFAULTS,
		key: "wine",
		name: "Wine",
		hex: "#6d1a36",
		prices: [[0, 2.5]],
		minTechLevel: 0.625,
		labels: ["wine"],
	},
	{
		...DEFAULTS,
		key: "olive_oil",
		name: "Olive oil",
		hex: "#9fae2e",
		prices: [[0, 1.25]],
		minTechLevel: 1,
		labels: ["olives"],
	},
	{
		...DEFAULTS,
		key: "wool",
		name: "Wool",
		hex: "#a9a08c",
		prices: [
			[0, 2.5],
			[4.667, 3.4],
		],
		minTechLevel: 1,
		labels: ["wool"],
	},
	{
		...DEFAULTS,
		key: "cotton",
		name: "Cotton",
		hex: "#a8dfe4",
		prices: [
			[0, 3],
			[4.667, 4.35],
		],
		minTechLevel: 1,
		labels: ["cotton"],
	},
	{
		...DEFAULTS,
		key: "flax",
		name: "Flax",
		hex: "#7fa79a",
		prices: [[0, 2]],
		minTechLevel: 0.625,
		labels: ["fiber_crops"],
	},
	{
		...DEFAULTS,
		key: "naval_supplies",
		name: "Naval supplies",
		hex: "#2f6f73",
		prices: [
			[0, 2],
			[4.667, 3],
		],
		minTechLevel: 1.333,
		maxTechLevel: 6,
	},
	{
		...DEFAULTS,
		key: "copper",
		name: "Copper",
		hex: "#c2692f",
		prices: [
			[0, 3],
			[3.692, 4.5],
			[4.5, 3],
		],
		minTechLevel: 1,
		labels: ["copper"],
		ores: ["copper"],
	},
	{
		...DEFAULTS,
		key: "tin",
		name: "Tin",
		hex: "#8fa3d6",
		prices: [[0, 3]],
		minTechLevel: 1,
		labels: ["tin"],
		ores: ["tin"],
	},
	{
		...DEFAULTS,
		key: "lead",
		name: "Lead",
		hex: "#4a5a8a",
		prices: [[0, 3]],
		minTechLevel: 1.333,
		labels: ["lead"],
		ores: ["leadZinc"],
	},
	{
		...DEFAULTS,
		key: "iron",
		name: "Iron",
		hex: "#3e4448",
		prices: [
			[0, 3],
			[4.5, 4.5],
			[5, 3],
		],
		minTechLevel: 2,
		labels: ["iron"],
		ores: ["iron"],
	},
	{
		...DEFAULTS,
		key: "gold",
		name: "Gold",
		hex: "#c79a10",
		prices: [[0, 7.5]],
		minTechLevel: 1,
		labels: ["goods_gold"],
		ores: ["gold"],
	},
	{
		...DEFAULTS,
		key: "silver",
		name: "Silver",
		hex: "#bcc3d6",
		prices: [[0, 5.6]],
		minTechLevel: 1,
		labels: ["silver"],
		ores: ["silver"],
	},
	{
		...DEFAULTS,
		key: "gems",
		name: "Gems",
		hex: "#0f8593",
		prices: [[0, 4]],
		minTechLevel: 0,
		labels: ["gems", "pearls"],
		ores: ["gems"],
	},
	{
		...DEFAULTS,
		key: "ivory",
		name: "Ivory",
		hex: "#d8c7a3",
		prices: [
			[0, 4],
			[4.667, 5],
		],
		minTechLevel: 0,
		maxTechLevel: 7,
		labels: ["ivory"],
	},
	{
		...DEFAULTS,
		key: "spices",
		name: "Spices",
		hex: "#e0781b",
		prices: [
			[0, 3],
			[4.167, 4.5],
			[4.333, 3],
		],
		minTechLevel: 1.667,
		labels: ["spices"],
	},
	{
		...DEFAULTS,
		key: "sugar",
		name: "Sugar",
		hex: "#e6d9b8",
		prices: [
			[0, 3],
			[4.333, 4.5],
		],
		minTechLevel: 1.333,
		labels: ["sugar"],
	},
	{
		...DEFAULTS,
		key: "tea",
		name: "Tea",
		hex: "#1f5c3a",
		prices: [
			[0, 2],
			[4.333, 2.5],
		],
		minTechLevel: 2.333,
		labels: ["tea"],
	},
	{
		...DEFAULTS,
		key: "coffee",
		name: "Coffee",
		hex: "#3a2318",
		prices: [
			[0, 3],
			[4.167, 4.5],
			[4.333, 3],
		],
		minTechLevel: 4,
		labels: ["coffee"],
	},
	{
		...DEFAULTS,
		key: "cocoa",
		name: "Cocoa",
		hex: "#6e4128",
		prices: [[0, 4]],
		minTechLevel: 1.333,
		labels: ["cocoa"],
	},
	{
		...DEFAULTS,
		key: "tobacco",
		name: "Tobacco",
		hex: "#4f6b3a",
		prices: [
			[0, 3],
			[4.333, 4.5],
		],
		minTechLevel: 0.625,
		labels: ["tobacco"],
	},
	{
		...DEFAULTS,
		key: "silk",
		name: "Silk",
		hex: "#a4243b",
		prices: [[0, 4]],
		minTechLevel: 1,
		labels: ["silk"],
	},
	{
		...DEFAULTS,
		key: "dyes",
		name: "Dyes",
		hex: "#7e3c9c",
		prices: [
			[0, 4],
			[5.5, 2],
		],
		minTechLevel: 1.333,
		labels: ["dyes", "alum"],
	},
	{
		...DEFAULTS,
		key: "incense",
		name: "Incense",
		hex: "#3fa0a0",
		prices: [[0, 2.5]],
		minTechLevel: 1.333,
		labels: ["incense"],
	},
	{
		...DEFAULTS,
		key: "medicines",
		name: "Medicines",
		hex: "#d58fb8",
		prices: [[0, 1]],
		minTechLevel: 1.333,
		labels: ["medicaments"],
	},
	{
		...DEFAULTS,
		key: "coal",
		name: "Coal",
		hex: "#22232a",
		prices: [
			[0, 2.25],
			[4.667, 7],
		],
		minTechLevel: 2,
		labels: ["coal"],
		ores: ["coal"],
	},
	{
		...DEFAULTS,
		key: "petroleum",
		name: "Petroleum",
		hex: "#1e9664",
		prices: [
			[0, 3],
			[6, 7],
		],
		minTechLevel: 5,
		labels: ["oil_and_gas"],
		ores: ["oilAndGas"],
		systems: ["oil", "bitumen"],
	},
	{
		...DEFAULTS,
		key: "natural_gas",
		name: "Natural gas",
		hex: "#6fd9a0",
		prices: [[0, 2.7]],
		minTechLevel: 6,
		ores: ["oilAndGas"],
		systems: ["gas"],
	},
	{
		...DEFAULTS,
		key: "rubber",
		name: "Rubber",
		hex: "#5b4a6b",
		prices: [[0, 3]],
		minTechLevel: 5,
		labels: ["rubber"],
	},
]

const MADE: readonly GoodSpec[] = [
	{
		...DEFAULTS,
		key: "cloth",
		name: "Cloth",
		hex: "#3f6fd1",
		prices: [[0, 3]],
		minTechLevel: 0.625,
		inputs: [["wool", "cotton", "flax", "silk"]],
	},
	{
		...DEFAULTS,
		key: "fine_wares",
		name: "Fine wares",
		hex: "#c2508f",
		prices: [
			[0, 3],
			[4.667, 1.5],
		],
		minTechLevel: 0.625,
		inputs: [
			["timber", "stone"],
			["dyes", "stone"],
		],
	},
	{
		...DEFAULTS,
		key: "glass",
		name: "Glass",
		hex: "#6fc7d9",
		prices: [[0, 3]],
		minTechLevel: 2.667,
		inputs: [["stone"]],
	},
	{
		...DEFAULTS,
		key: "paper",
		name: "Paper",
		hex: "#e8c94f",
		prices: [[0, 3.5]],
		minTechLevel: 2.333,
		inputs: [["timber", "cotton", "flax"]],
	},
	{
		...DEFAULTS,
		key: "metalwares",
		name: "Metalwares",
		hex: "#8c3b2e",
		prices: [[0, 3]],
		minTechLevel: 1,
		inputs: [
			["iron", "copper"],
			["iron", "tin", "lead"],
		],
	},
	{
		...DEFAULTS,
		key: "steel",
		name: "Steel",
		hex: "#5f7f9f",
		prices: [[0, 3.75]],
		minTechLevel: 5.5,
		inputs: [["iron"], ["coal"]],
	},
	{
		...DEFAULTS,
		key: "machinery",
		name: "Machinery",
		hex: "#d9622b",
		prices: [[0, 4.5]],
		minTechLevel: 5,
		inputs: [["iron"], ["coal", "timber"]],
	},
	{
		...DEFAULTS,
		key: "chemicals",
		name: "Chemicals",
		hex: "#9acd32",
		prices: [[0, 3]],
		minTechLevel: 5.5,
		inputs: [["coal", "petroleum", "natural_gas", "salt"]],
	},
	{
		...DEFAULTS,
		key: "vehicles",
		name: "Vehicles",
		hex: "#e03c4a",
		prices: [[0, 7.5]],
		minTechLevel: 6,
		inputs: [["iron"], ["petroleum", "rubber"]],
	},
	{
		...DEFAULTS,
		key: "electronics",
		name: "Electronics",
		hex: "#7b5cff",
		prices: [[0, 5.6]],
		minTechLevel: 6,
		inputs: [["copper"], ["tin", "silver", "gold"]],
	},
]

function hexColor(hex: string): [number, number, number] {
	const n = Number.parseInt(hex.slice(1), 16)
	return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]
}

function buildCatalogue(): readonly Good[] {
	const specs = [...RAW, ...MADE]
	const indexOf = new Map(specs.map((spec, index) => [spec.key, index]))
	return specs.map(({ hex, inputs, ...spec }, index) => ({
		...spec,
		index,
		color: hexColor(hex),
		inputs: inputs.map((group) =>
			Int32Array.from(group, (key) => {
				const input = indexOf.get(key)
				if (input === undefined) throw new Error(`Unknown material ${key}`)
				return input
			}),
		),
	}))
}

const ALL = buildCatalogue()

function labelGoods(fallback: boolean): Int8Array {
	return Int8Array.from(TRADE_GOODS_TABLE.tradeGoodLabels, (label) =>
		ALL.findIndex((good) =>
			(fallback ? good.fallbackLabels : good.labels).includes(label),
		),
	)
}

const MADE_GOODS = ALL.filter((good) => good.inputs.length > 0).map(
	(good) => good.index,
)

function price({ good, leaderLevel }: PriceParams): number {
	const { prices } = ALL[good]
	return (prices.findLast(([from]) => leaderLevel >= from) ?? prices[0])[1]
}

function traded({ good, techLevel, leaderLevel }: TradedParams): boolean {
	const { minTechLevel, maxTechLevel } = ALL[good]
	return techLevel >= minTechLevel && leaderLevel < maxTechLevel
}

function byKey(key: string): number {
	return ALL.findIndex((good) => good.key === key)
}

export const GOODS = {
	all: ALL,
	made: MADE_GOODS,
	byLabel: labelGoods(false),
	fallbackByLabel: labelGoods(true),
	byKey,
	price,
	traded,
}
