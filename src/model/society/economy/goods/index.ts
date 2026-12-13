import { ECONOMY_TUNING } from "@/model/society/economy/economy-tuning"
import { TASTE } from "@/model/society/economy/goods/taste"
import type {
	CatalogueSpec,
	Eu5ShareParams,
	FormatQuantityParams,
	Good,
	MadeGoodSpec,
	NeedCategory,
	RawGoodSpec,
} from "@/model/society/economy/goods/types"
import { TRADE_GOODS } from "@/model/society/infrastructure/trade/trade-goods"
import { TRADE_GOODS_TABLE } from "@/model/society/infrastructure/trade/trade-goods-table"

const NEED_CATEGORIES: readonly NeedCategory[] = [
	"food",
	"utilities",
	"construction",
	"military",
	"luxury",
]

// FMG src/data/goods.ts (MIT) through plans/market-economy-port.md DP2: value,
// carriage, unit and demand coverage per placed label; minTechLevel is FMG's
// development converted to TL. Tin is lowered to TL 1 (Bronze Age anchor).
// Values and carriage are FMG value units, converted to ducats when built.
// Oil and gas waits for TL 5: commercial oil wells began in the 1850s. Raw
// goods have no recipes. Iron is bought directly for nails and fittings in
// building: construction 1.4 gives it 8.7% of construction spending at value
// prices, its share of the deferred demand plan's urban rates at EU5 prices
// (0.0048 × 3 of 0.165 in EU5 price units over iron, clay, stone, marble, lead, masonry,
// pottery, glass and two thirds of lumber).
const RAW: readonly RawGoodSpec[] = [
	{
		key: "alum",
		value: 4.5,
		carriage: 0.5,
		unit: "bag",
		coverage: {},
		minTechLevel: 1.333,
	},
	{
		key: "honey",
		value: 2,
		carriage: 0.3,
		unit: "barrel",
		coverage: { food: 0.6 },
		minTechLevel: 0,
	},
	{
		key: "clay",
		value: 1.5,
		carriage: 0.5,
		unit: "wain",
		coverage: { construction: 1 },
		minTechLevel: 0,
	},
	{
		key: "coal",
		value: 8,
		carriage: 0.6,
		unit: "wain",
		coverage: { utilities: 0.55 },
		minTechLevel: 1,
	},
	{
		key: "cocoa",
		value: 7,
		carriage: 0.5,
		unit: "bag",
		coverage: { luxury: 1 },
		minTechLevel: 2.333,
	},
	{
		key: "coffee",
		value: 7,
		carriage: 0.5,
		unit: "bag",
		coverage: { luxury: 1 },
		minTechLevel: 2.333,
	},
	{
		key: "copper",
		value: 4,
		carriage: 0.7,
		unit: "wagon",
		coverage: {},
		minTechLevel: 1,
	},
	{
		key: "cotton",
		value: 2,
		carriage: 0.4,
		unit: "bale",
		coverage: {},
		minTechLevel: 1,
	},
	{
		key: "dyes",
		value: 4.5,
		carriage: 0.5,
		unit: "bag",
		coverage: {},
		minTechLevel: 1.333,
	},
	{
		key: "fiber_crops",
		value: 0.5,
		carriage: 0.5,
		unit: "wain",
		coverage: {},
		minTechLevel: 0.625,
	},
	{
		key: "fish",
		value: 1.5,
		carriage: 0.6,
		unit: "wain",
		coverage: { food: 0.75 },
		minTechLevel: 0,
	},
	{
		key: "fruit",
		value: 2,
		carriage: 0.5,
		unit: "wain",
		coverage: { food: 1 },
		minTechLevel: 0.625,
	},
	{
		key: "fur",
		value: 3,
		carriage: 0.3,
		unit: "pelt",
		coverage: { utilities: 0.25, luxury: 0.75 },
		minTechLevel: 0,
	},
	{
		key: "gems",
		value: 16,
		carriage: 0.8,
		unit: "gem",
		coverage: { luxury: 0.5 },
		minTechLevel: 0.625,
	},
	{
		key: "goods_gold",
		value: 13,
		carriage: 0.8,
		unit: "bullion",
		coverage: {},
		minTechLevel: 1,
	},
	{
		key: "grain",
		value: 1.5,
		carriage: 0.5,
		unit: "wain",
		coverage: { food: 0.4 },
		minTechLevel: 0.625,
	},
	{
		key: "horses",
		value: 3,
		carriage: 0.4,
		unit: "head",
		coverage: { utilities: 0.45, military: 0.9 },
		minTechLevel: 1.333,
	},
	{
		key: "incense",
		value: 11,
		carriage: 0.8,
		unit: "chest",
		coverage: { luxury: 1 },
		minTechLevel: 1.333,
	},
	{
		key: "iron",
		value: 3,
		carriage: 0.7,
		unit: "wagon",
		coverage: { construction: 1.4 },
		minTechLevel: 2,
	},
	{
		key: "ivory",
		value: 15,
		carriage: 0.3,
		unit: "tusk",
		coverage: { luxury: 0.55 },
		minTechLevel: 0,
	},
	{
		key: "lead",
		value: 4.5,
		carriage: 0.7,
		unit: "wagon",
		coverage: { construction: 0.75 },
		minTechLevel: 1.333,
	},
	{
		key: "legumes",
		value: 1.5,
		carriage: 0.5,
		unit: "wain",
		coverage: { food: 0.4 },
		minTechLevel: 0.625,
	},
	{
		key: "livestock",
		value: 2,
		carriage: 0.3,
		unit: "head",
		coverage: { food: 1 },
		minTechLevel: 0.625,
	},
	{
		key: "lumber",
		value: 1,
		carriage: 0.5,
		unit: "pile",
		coverage: { utilities: 0.4, construction: 0.8 },
		minTechLevel: 0,
	},
	{
		key: "marble",
		value: 4.5,
		carriage: 1,
		unit: "pallet",
		coverage: { construction: 0.75, luxury: 0.6 },
		minTechLevel: 1.333,
	},
	{
		key: "medicaments",
		value: 11,
		carriage: 0.8,
		unit: "chest",
		coverage: { luxury: 1 },
		minTechLevel: 1.333,
	},
	{
		key: "oil_and_gas",
		value: 8,
		carriage: 0.7,
		unit: "barrel",
		coverage: { utilities: 0.65 },
		minTechLevel: 5,
	},
	{
		key: "olives",
		value: 1.5,
		carriage: 0.3,
		unit: "barrel",
		coverage: { food: 0.4 },
		minTechLevel: 1,
	},
	{
		key: "pearls",
		value: 15,
		carriage: 0.6,
		unit: "pearl",
		coverage: { luxury: 0.6 },
		minTechLevel: 0.625,
	},
	{
		key: "salt",
		value: 2,
		carriage: 0.4,
		unit: "bag",
		coverage: { utilities: 1 },
		minTechLevel: 0.625,
	},
	{
		key: "sand",
		value: 1,
		carriage: 0.5,
		unit: "wain",
		coverage: {},
		minTechLevel: 0,
	},
	{
		key: "silk",
		value: 9,
		carriage: 0.4,
		unit: "bolt",
		coverage: { luxury: 1 },
		minTechLevel: 1,
	},
	{
		key: "silver",
		value: 7,
		carriage: 0.7,
		unit: "bullion",
		coverage: {},
		minTechLevel: 1,
	},
	{
		key: "spices",
		value: 17,
		carriage: 1,
		unit: "chest",
		coverage: { luxury: 1 },
		minTechLevel: 1.667,
	},
	{
		key: "stone",
		value: 1.5,
		carriage: 1,
		unit: "pallet",
		coverage: { construction: 1 },
		minTechLevel: 0,
	},
	{
		key: "sugar",
		value: 4,
		carriage: 0.5,
		unit: "bag",
		coverage: { food: 0.3, luxury: 0.7 },
		minTechLevel: 1.333,
	},
	{
		key: "tea",
		value: 7,
		carriage: 0.5,
		unit: "bag",
		coverage: { luxury: 1 },
		minTechLevel: 2.333,
	},
	{
		key: "tin",
		value: 4.5,
		carriage: 0.7,
		unit: "wagon",
		coverage: {},
		minTechLevel: 1,
	},
	{
		key: "tobacco",
		value: 3,
		carriage: 0.5,
		unit: "bag",
		coverage: { luxury: 1 },
		minTechLevel: 0.625,
	},
	{
		key: "wild_game",
		value: 2,
		carriage: 0.5,
		unit: "wain",
		coverage: { food: 1 },
		minTechLevel: 0,
	},
	{
		key: "wine",
		value: 8,
		carriage: 0.3,
		unit: "barrel",
		coverage: { food: 1, luxury: 0.5 },
		minTechLevel: 0.625,
	},
	{
		key: "wool",
		value: 2,
		carriage: 0.4,
		unit: "bale",
		coverage: {},
		minTechLevel: 1,
	},
]

// The produced goods and recipe ingredient sets of the EU5 1.3 Goods and Urban
// buildings tables (plans/deferred/market-demand-model.md), mapped onto placed
// labels: wheat, maize, sturdy grains, rice and potato are grain; beeswax is
// honey. Amber and mercury recipes, the gold and silver refining rows and the
// apothecary medicaments rows are dropped, so no good is both raw and made.
// Goods carried over from FMG keep FMG value, carriage, coverage and TL
// (garments → fine cloth, ceramics → pottery, sails → naval supplies, arms →
// weaponry); new goods take 3× their EU5 default price, the fine cloth to
// garments ratio. Stone tools and stone-tipped weapons need no metal, so tools
// and weaponry start at TL 0; lacquer at TL 2 (Zhou China); porcelain with
// gunpowder at TL 3.231 (Tang China). Each recipe keeps its EU5 input amounts;
// a recipe that became a duplicate keeps the first row's (wheat's for grain).
// Recipe gates, on the tech-level ages: copper tools at the Copper Age (1),
// bronze at the Bronze Age (1.333), iron and charcoal-fired smithing at the
// Iron Age (2); printed books with movable metal type at the Renaissance (4,
// Gutenberg c. 1450); coal-fired glass at the Age of Discovery (4.167, English
// glasshouses from the 1610s); lead crystal at the Scientific Revolution
// (4.333, Ravenscroft 1676); wood-pulp paper at the Industrial Revolution (5,
// Keller 1844). Steel is left out: iron goes straight into tools and weaponry.
// Charcoal (TL 1, from lumber with tar's amounts at coal's EU5 price) fuels
// smithing until coke: raw coal's sulphur spoils iron, so EU5's coal-fired
// tools and weaponry wait for coke smelting (4.5, Darby 1709) and each has a
// charcoal twin with the same amounts. Artillery has no EU5 production method
// (EU5 1.3 lists cannons only as an input to coastal forts and naval
// batteries), so its amounts are ours; each recipe has a cost share near 0.80,
// inside the 0.74-0.83 band of the EU5 recipes. Gates on the tech-level ages:
// cast bronze and wrought iron at the Late Middle Ages (3.692: the earliest
// European guns, Milemete 1326 and Crecy 1346, were bronze; Mons Meg, 1449, was
// forged from iron bars); cast iron at the Age of Discovery (4.167, Ralph
// Hogge's first English iron guns, 1543); coke-fired cast iron with coke
// smelting (4.5, Darby 1709). Lumber stands for gun carriages.
// EU5 default prices (plans/deferred/market-demand-model.md, EU5 1.3 Goods
// table) of every good in a recipe; grain is wheat, honey beeswax. They turn
// each recipe's EU5 input amounts into a cost share of its output.
const EU5_PRICE: Readonly<Record<string, number>> = {
	alum: 3,
	artillery: 4,
	beer: 2,
	books: 3,
	clay: 0.5,
	cloth: 3,
	charcoal: 2,
	coal: 2,
	copper: 3,
	cotton: 3,
	dyes: 4,
	fiber_crops: 2,
	fine_cloth: 6,
	fruit: 1,
	fur: 2,
	furniture: 3,
	gems: 4,
	glass: 3,
	goods_gold: 8,
	grain: 1,
	honey: 2,
	iron: 3,
	ivory: 4,
	jewelry: 5,
	lacquerware: 5,
	lead: 2,
	leather: 3,
	liquor: 2.5,
	livestock: 1.5,
	lumber: 1.5,
	masonry: 1,
	naval_supplies: 3,
	paper: 2,
	pearls: 4,
	porcelain: 3,
	pottery: 1,
	sand: 0.5,
	silk: 4,
	silver: 6,
	stone: 1,
	sugar: 3,
	tar: 2,
	tin: 2,
	tools: 3,
	weaponry: 3,
	wild_game: 1,
	wine: 2,
	wool: 2.5,
}

const MADE: readonly MadeGoodSpec[] = [
	{
		key: "tar",
		name: "Tar",
		value: 3,
		carriage: 0.6,
		unit: "barrel",
		coverage: { utilities: 0.1 },
		minTechLevel: 0,
		recipes: [{ inputs: [["lumber", 1.111]], minTechLevel: 0 }],
		hex: "#727272",
	},
	{
		key: "charcoal",
		name: "Charcoal",
		value: 8,
		carriage: 0.6,
		unit: "wain",
		coverage: {},
		minTechLevel: 1,
		recipes: [{ inputs: [["lumber", 1.111]], minTechLevel: 0 }],
		hex: "#3b3b3b",
	},
	{
		key: "tools",
		name: "Tools",
		value: 16,
		carriage: 1.2,
		unit: "set",
		coverage: { utilities: 0.6 },
		minTechLevel: 0,
		recipes: [
			{
				inputs: [
					["charcoal", 0.159],
					["iron", 0.635],
				],
				minTechLevel: 2,
			},
			{
				inputs: [
					["coal", 0.159],
					["iron", 0.635],
				],
				minTechLevel: 4.5,
			},
			{ inputs: [["iron", 0.8]], minTechLevel: 2 },
			{ inputs: [["copper", 0.833]], minTechLevel: 1 },
			{ inputs: [["stone", 2.5]], minTechLevel: 0 },
			{
				inputs: [
					["copper", 0.792],
					["tin", 0.063],
				],
				minTechLevel: 1.333,
			},
		],
		hex: "#808080",
	},
	{
		key: "pottery",
		name: "Pottery",
		value: 3,
		carriage: 1,
		unit: "crate",
		coverage: { utilities: 0.8, construction: 0.3 },
		minTechLevel: 0,
		recipes: [
			{
				inputs: [
					["clay", 0.967],
					["lumber", 0.086],
					["tools", 0.043],
				],
				minTechLevel: 0,
			},
		],
		hex: "#c1440e",
	},
	{
		key: "masonry",
		name: "Masonry",
		value: 3,
		carriage: 1,
		unit: "pallet",
		coverage: { construction: 1 },
		minTechLevel: 0,
		recipes: [
			{
				inputs: [
					["lumber", 0.38],
					["tools", 0.088],
				],
				minTechLevel: 0,
			},
			{ inputs: [["clay", 1.666]], minTechLevel: 0 },
			{ inputs: [["stone", 0.834]], minTechLevel: 0 },
		],
		hex: "#b0a89a",
	},
	{
		key: "leather",
		name: "Leather",
		value: 6,
		carriage: 0.4,
		unit: "roll",
		coverage: { utilities: 0.6, military: 0.4 },
		minTechLevel: 0,
		recipes: [
			{
				inputs: [
					["sand", 0.407],
					["tar", 0.049],
					["tools", 0.098],
					["wild_game", 1.628],
				],
				minTechLevel: 0,
			},
			{
				inputs: [
					["livestock", 1.054],
					["sand", 0.439],
					["tar", 0.053],
					["tools", 0.106],
				],
				minTechLevel: 0,
			},
		],
		hex: "#8b5a2b",
	},
	{
		key: "cloth",
		name: "Cloth",
		value: 6,
		carriage: 0.3,
		unit: "bolt",
		coverage: { utilities: 0.6 },
		minTechLevel: 0.625,
		recipes: [
			{
				inputs: [
					["dyes", 0.098],
					["wool", 0.732],
				],
				minTechLevel: 0,
			},
			{
				inputs: [
					["dyes", 0.092],
					["fiber_crops", 0.926],
				],
				minTechLevel: 0,
			},
			{
				inputs: [
					["cotton", 0.629],
					["dyes", 0.084],
				],
				minTechLevel: 0,
			},
			{ inputs: [["cotton", 0.8]], minTechLevel: 0 },
			{ inputs: [["fiber_crops", 1.2]], minTechLevel: 0 },
			{ inputs: [["wool", 0.96]], minTechLevel: 0 },
		],
		hex: "#e8e69c",
	},
	{
		key: "fine_cloth",
		name: "Fine Cloth",
		value: 18,
		carriage: 0.5,
		unit: "bolt",
		coverage: { utilities: 0.5, luxury: 0.7 },
		minTechLevel: 1.333,
		recipes: [
			{
				inputs: [
					["cloth", 1.359],
					["dyes", 0.092],
				],
				minTechLevel: 0,
			},
			{
				inputs: [
					["dyes", 0.091],
					["silk", 1.02],
				],
				minTechLevel: 0,
			},
			{
				inputs: [
					["alum", 0.04],
					["cloth", 1.282],
					["dyes", 0.162],
				],
				minTechLevel: 0,
			},
			{
				inputs: [
					["alum", 0.04],
					["dyes", 0.162],
					["silk", 0.962],
				],
				minTechLevel: 0,
			},
			{
				inputs: [
					["cloth", 1.129],
					["fur", 0.706],
				],
				minTechLevel: 0,
			},
			{
				inputs: [
					["dyes", 0.2],
					["wool", 1.6],
				],
				minTechLevel: 0,
			},
			{
				inputs: [
					["fur", 0.571],
					["silk", 0.914],
				],
				minTechLevel: 0,
			},
			{
				inputs: [
					["fur", 0.706],
					["wool", 1.355],
				],
				minTechLevel: 0,
			},
			{
				inputs: [
					["alum", 0.068],
					["dyes", 0.302],
					["wool", 1.355],
				],
				minTechLevel: 0,
			},
		],
		hex: "#bd21ec",
	},
	{
		key: "furniture",
		name: "Furniture",
		value: 9,
		carriage: 1,
		unit: "piece",
		coverage: { utilities: 0.5, luxury: 0.4 },
		minTechLevel: 1,
		recipes: [
			{
				inputs: [
					["dyes", 0.112],
					["lumber", 0.959],
					["tools", 0.112],
				],
				minTechLevel: 0,
			},
		],
		hex: "#8b5e3c",
	},
	{
		key: "lacquerware",
		name: "Lacquerware",
		value: 15,
		carriage: 0.5,
		unit: "piece",
		coverage: { luxury: 1 },
		minTechLevel: 2,
		recipes: [
			{
				inputs: [
					["dyes", 0.452],
					["lumber", 1.131],
					["tools", 0.113],
				],
				minTechLevel: 0,
			},
		],
		hex: "#a52a2a",
	},
	{
		key: "glass",
		name: "Glass",
		value: 5,
		carriage: 1,
		unit: "wain",
		coverage: { construction: 0.3, luxury: 0.5 },
		minTechLevel: 2.667,
		recipes: [
			{
				inputs: [
					["alum", 0.036],
					["coal", 0.209],
					["lumber", 0.139],
					["sand", 0.834],
					["stone", 0.07],
					["tools", 0.334],
				],
				minTechLevel: 4.167,
			},
			{
				inputs: [
					["alum", 0.038],
					["lead", 0.086],
					["lumber", 0.306],
					["sand", 0.956],
					["tools", 0.392],
				],
				minTechLevel: 4.333,
			},
			{
				inputs: [
					["lumber", 0.258],
					["sand", 1.288],
					["tools", 0.49],
				],
				minTechLevel: 0,
			},
		],
		hex: "#a0c8e8",
	},
	{
		key: "porcelain",
		name: "Porcelain",
		value: 9,
		carriage: 0.8,
		unit: "crate",
		coverage: { luxury: 1 },
		minTechLevel: 3.231,
		recipes: [
			{
				inputs: [
					["clay", 2.462],
					["coal", 0.308],
					["tools", 0.154],
				],
				minTechLevel: 0,
			},
		],
		hex: "#e8f0ff",
	},
	{
		key: "paper",
		name: "Paper",
		value: 4,
		carriage: 0.3,
		unit: "ream",
		coverage: { utilities: 0.3 },
		minTechLevel: 2.333,
		recipes: [
			{
				inputs: [
					["cloth", 0.064],
					["fiber_crops", 0.644],
				],
				minTechLevel: 0,
			},
			{ inputs: [["lumber", 0.988]], minTechLevel: 5 },
			{
				inputs: [
					["cloth", 0.123],
					["fiber_crops", 0.492],
					["lumber", 0.123],
				],
				minTechLevel: 0,
			},
			{ inputs: [["fiber_crops", 0.8]], minTechLevel: 0 },
			{
				inputs: [
					["cloth", 0.48],
					["lumber", 0.107],
				],
				minTechLevel: 0,
			},
			{
				inputs: [
					["fiber_crops", 0.667],
					["lumber", 0.222],
				],
				minTechLevel: 0,
			},
			{
				inputs: [
					["leather", 0.37],
					["lumber", 0.37],
				],
				minTechLevel: 0,
			},
		],
		hex: "#f5f5dc",
	},
	{
		key: "books",
		name: "Books",
		value: 21,
		carriage: 0.6,
		unit: "volume",
		coverage: { luxury: 0.7 },
		minTechLevel: 2.333,
		recipes: [
			{
				inputs: [
					["lead", 0.142],
					["lumber", 0.226],
					["paper", 0.779],
					["tools", 0.014],
				],
				minTechLevel: 4,
			},
			{
				inputs: [
					["dyes", 0.168],
					["lumber", 0.333],
					["paper", 0.665],
				],
				minTechLevel: 0,
			},
		],
		hex: "#deb887",
	},
	{
		key: "naval_supplies",
		name: "Naval Supplies",
		value: 11,
		carriage: 1,
		unit: "load",
		coverage: { military: 1 },
		minTechLevel: 1.333,
		recipes: [
			{
				inputs: [
					["cloth", 0.057],
					["fiber_crops", 0.342],
					["lumber", 0.456],
					["tar", 0.342],
				],
				minTechLevel: 0,
			},
		],
		hex: "#704a24",
	},
	{
		key: "weaponry",
		name: "Weaponry",
		value: 21,
		carriage: 1.6,
		unit: "set",
		coverage: { military: 2 },
		minTechLevel: 0,
		recipes: [
			{
				inputs: [
					["charcoal", 0.278],
					["iron", 0.222],
					["lumber", 0.278],
					["tools", 0.222],
				],
				minTechLevel: 2,
			},
			{
				inputs: [
					["coal", 0.278],
					["iron", 0.222],
					["lumber", 0.278],
					["tools", 0.222],
				],
				minTechLevel: 4.5,
			},
			{
				inputs: [
					["charcoal", 0.303],
					["lumber", 0.252],
					["tools", 0.505],
				],
				minTechLevel: 2,
			},
			{
				inputs: [
					["coal", 0.303],
					["lumber", 0.252],
					["tools", 0.505],
				],
				minTechLevel: 4.5,
			},
			{
				inputs: [
					["lumber", 0.158],
					["stone", 2.263],
				],
				minTechLevel: 0,
			},
			{
				inputs: [
					["gems", 0.232],
					["lumber", 0.277],
					["stone", 1.157],
				],
				minTechLevel: 0,
			},
		],
		hex: "#555555",
	},
	{
		key: "artillery",
		name: "Artillery",
		value: 12,
		carriage: 1.8,
		unit: "gun",
		coverage: { military: 1.15 },
		minTechLevel: 3.692,
		recipes: [
			{
				inputs: [
					["copper", 0.6],
					["tin", 0.25],
					["charcoal", 0.3],
					["lumber", 0.2],
				],
				minTechLevel: 3.692,
			},
			{
				inputs: [
					["iron", 0.6],
					["charcoal", 0.4],
					["lumber", 0.2],
					["tools", 0.1],
				],
				minTechLevel: 3.692,
			},
			{
				inputs: [
					["iron", 0.7],
					["charcoal", 0.4],
					["lumber", 0.2],
				],
				minTechLevel: 4.167,
			},
			{
				inputs: [
					["iron", 0.7],
					["coal", 0.4],
					["lumber", 0.2],
				],
				minTechLevel: 4.5,
			},
		],
		hex: "#4a4a52",
	},
	{
		key: "jewelry",
		name: "Jewelry",
		value: 31,
		carriage: 1.4,
		unit: "piece",
		coverage: { luxury: 1.2 },
		minTechLevel: 1,
		recipes: [
			{
				inputs: [
					["gems", 0.095],
					["goods_gold", 0.473],
				],
				minTechLevel: 0,
			},
			{
				inputs: [
					["gems", 0.095],
					["silver", 0.631],
				],
				minTechLevel: 0,
			},
			{
				inputs: [
					["goods_gold", 0.473],
					["ivory", 0.095],
				],
				minTechLevel: 0,
			},
			{
				inputs: [
					["goods_gold", 0.473],
					["pearls", 0.095],
				],
				minTechLevel: 0,
			},
			{
				inputs: [
					["ivory", 0.095],
					["silver", 0.631],
				],
				minTechLevel: 0,
			},
			{
				inputs: [
					["pearls", 0.095],
					["silver", 0.631],
				],
				minTechLevel: 0,
			},
			{
				inputs: [
					["copper", 1.263],
					["gems", 0.095],
				],
				minTechLevel: 0,
			},
			{
				inputs: [
					["copper", 1.263],
					["ivory", 0.095],
				],
				minTechLevel: 0,
			},
			{
				inputs: [
					["copper", 1.263],
					["pearls", 0.095],
				],
				minTechLevel: 0,
			},
		],
		hex: "#81d8d0",
	},
	{
		key: "beer",
		name: "Beer",
		value: 9,
		carriage: 0.6,
		unit: "barrel",
		coverage: { food: 1.2 },
		minTechLevel: 0.625,
		recipes: [
			{
				inputs: [
					["grain", 1.104],
					["lumber", 0.126],
					["tools", 0.063],
				],
				minTechLevel: 0,
			},
			{
				inputs: [
					["grain", 1.3],
					["pottery", 0.3],
				],
				minTechLevel: 0,
			},
			{
				inputs: [
					["grain", 0.5],
					["honey", 0.25],
					["lumber", 0.2],
					["tools", 0.1],
				],
				minTechLevel: 0,
			},
			{
				inputs: [
					["fruit", 1],
					["lumber", 0.2],
					["tools", 0.1],
				],
				minTechLevel: 0,
			},
		],
		hex: "#fbb117",
	},
	{
		key: "liquor",
		name: "Liquor",
		value: 14,
		carriage: 0.6,
		unit: "vessel",
		coverage: { luxury: 1 },
		minTechLevel: 3.231,
		recipes: [
			{
				inputs: [
					["glass", 0.133],
					["grain", 1.418],
					["pottery", 0.033],
				],
				minTechLevel: 0,
			},
			{
				inputs: [
					["glass", 0.106],
					["pottery", 0.028],
					["sugar", 0.502],
				],
				minTechLevel: 0,
			},
			{
				inputs: [
					["beer", 0.809],
					["glass", 0.095],
					["pottery", 0.095],
				],
				minTechLevel: 0,
			},
			{
				inputs: [
					["glass", 0.095],
					["pottery", 0.095],
					["wine", 0.809],
				],
				minTechLevel: 0,
			},
		],
		hex: "#8a0303",
	},
]

// Naval supplies outfit seagoing fleets: only settlements with ocean access
// make them.
const COASTAL_GOODS: ReadonlySet<string> = new Set(["naval_supplies"])

const MASS_UNITS: ReadonlySet<string> = new Set(["head", "bullion"])

function hexColor(hex: string): [number, number, number] {
	const n = Number.parseInt(hex.slice(1), 16)
	return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]
}

function eu5Price(key: string): number {
	const price = EU5_PRICE[key]
	if (price === undefined) throw new Error(`No EU5 price for ${key}`)
	return price
}

function eu5Share(params: Eu5ShareParams): number {
	return (params.input[1] * eu5Price(params.input[0])) / eu5Price(params.output)
}

function buildCatalogue(): readonly Good[] {
	const labels = TRADE_GOODS_TABLE.tradeGoodLabels
	const specs: CatalogueSpec[] = [
		...RAW.map(
			(spec): CatalogueSpec => ({
				...spec,
				name: TRADE_GOODS.tradeGoodDisplayName(spec.key),
				color: TRADE_GOODS.tradeGoodColor(labels.indexOf(spec.key)),
				recipes: [],
			}),
		),
		...MADE.map((spec) => ({ ...spec, color: hexColor(spec.hex) })),
	]
	const indexOf = new Map(specs.map((spec, index) => [spec.key, index]))
	const ingredientIndex = (key: string) => {
		const index = indexOf.get(key)
		if (index === undefined) throw new Error(`Unknown recipe ingredient ${key}`)
		return index
	}
	const shares = MADE.flatMap((spec) =>
		spec.recipes.map((recipe) =>
			recipe.inputs.reduce(
				(sum, input) => sum + eu5Share({ input, output: spec.key }),
				0,
			),
		),
	)
	const scale =
		(ECONOMY_TUNING.materialsShare * shares.length) /
		shares.reduce((sum, share) => sum + share, 0)
	const tasteGoods = specs.map((spec) => ({
		key: spec.key,
		luxuryCoverage: spec.coverage.luxury ?? 0,
	}))
	const tasteRural = TASTE.weights({ goods: tasteGoods, urban: false })
	const tasteUrban = TASTE.weights({ goods: tasteGoods, urban: true })
	return specs.map((spec, index) => {
		const placementLabel = labels.indexOf(spec.key)
		const coverage = Float64Array.from(
			NEED_CATEGORIES,
			(category) => spec.coverage[category] ?? 0,
		)
		return {
			index,
			key: spec.key,
			name: spec.name,
			placementLabel,
			value: spec.value * ECONOMY_TUNING.ducatsPerFmgValue,
			carriage: spec.carriage * ECONOMY_TUNING.ducatsPerFmgValue,
			unit: spec.unit,
			coverage,
			minTechLevel: spec.minTechLevel,
			depositTechLevel:
				placementLabel >= 0
					? Math.max(spec.minTechLevel, TRADE_GOODS.minTechLevel(spec.key))
					: Number.POSITIVE_INFINITY,
			recipes: spec.recipes.map((recipe) =>
				Int32Array.from(recipe.inputs, ([key]) => ingredientIndex(key)),
			),
			recipeInputs: spec.recipes.map((recipe) =>
				Float64Array.from(
					recipe.inputs,
					(input) =>
						(scale * eu5Share({ input, output: spec.key }) * spec.value) /
						specs[ingredientIndex(input[0])].value,
				),
			),
			recipeTechLevel: Float64Array.from(spec.recipes, (recipe) =>
				Math.max(spec.minTechLevel, recipe.minTechLevel),
			),
			recipeEu5Share: Float64Array.from(spec.recipes, (recipe) =>
				recipe.inputs.reduce(
					(sum, input) => sum + eu5Share({ input, output: spec.key }),
					0,
				),
			),
			coastal: COASTAL_GOODS.has(spec.key),
			tasteRural: tasteRural[index],
			tasteUrban: tasteUrban[index],
			color: spec.color,
		}
	})
}

const ALL = buildCatalogue()

function recipeOrder(goods: readonly Good[]): readonly number[] {
	const depth = new Int32Array(goods.length).fill(-1)
	const open = new Uint8Array(goods.length)
	const visit = (g: number): number => {
		if (depth[g] >= 0) return depth[g]
		if (open[g]) throw new Error(`Recipe cycle at ${goods[g].key}`)
		open[g] = 1
		let deepest = -1
		for (const recipe of goods[g].recipes)
			for (const ingredient of recipe)
				deepest = Math.max(deepest, visit(ingredient))
		open[g] = 0
		depth[g] = deepest + 1
		return depth[g]
	}
	return goods
		.map((good) => (visit(good.index), good.index))
		.sort((a, b) => depth[a] - depth[b] || a - b)
}

const ORDER = recipeOrder(ALL)

const BY_LABEL: Int32Array = (() => {
	const byLabel = new Int32Array(TRADE_GOODS_TABLE.tradeGoodLabels.length).fill(
		-1,
	)
	for (const good of ALL)
		if (good.placementLabel >= 0) byLabel[good.placementLabel] = good.index
	return byLabel
})()

function formatAmount(amount: number): string {
	if (amount !== 0 && Math.abs(amount) < 0.01)
		return amount > 0 ? "<0.01" : "−<0.01"
	if (Math.abs(amount) < 1)
		return amount.toLocaleString("en-US", { maximumSignificantDigits: 2 })
	const digits = Math.abs(amount) >= 100 ? 0 : Math.abs(amount) >= 10 ? 1 : 2
	return amount.toLocaleString("en-US", {
		maximumFractionDigits: digits,
		minimumFractionDigits: 0,
	})
}

function formatQuantity({ good, amount }: FormatQuantityParams): string {
	const plural =
		amount === 1 || MASS_UNITS.has(good.unit) ? good.unit : `${good.unit}s`
	return `${formatAmount(amount)} ${plural} of ${good.name.toLowerCase()}`
}

export const GOODS = {
	all: ALL,
	order: ORDER,
	categories: NEED_CATEGORIES,
	byLabel: BY_LABEL,
	formatQuantity,
	formatAmount,
}
