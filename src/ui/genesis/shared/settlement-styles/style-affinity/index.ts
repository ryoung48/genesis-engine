import { PASTA } from "@/model/climate/classification/pasta"
import type {
	ClimatePair,
	FitParams,
	FootingParams,
	StylePair,
} from "@/ui/genesis/shared/settlement-styles/style-affinity/types"
import type {
	SettlementStyle,
	StyleClimate,
} from "@/ui/genesis/shared/settlement-styles/types"

/** The first pattern that fits a Pasta climate's code names its building climate. */
const CLIMATE_CODES: readonly (readonly [RegExp, StyleClimate])[] = [
	[/^(TF|TG|.F|.G|CI)/, "polar"],
	[/^A/, "desert"],
	[/^(TU[rf]|TQf|HTf)/, "rainforest"],
	[/^(T|HTs|HD)/, "savanna"],
	[/^[CE]T/, "subtropical"],
	[/^.A?M/, "mediterranean"],
	[/^.A/, "steppe"],
	[/^(CDa|EDa)/, "temperate"],
	[/./, "boreal"],
]

const CLIMATE_OF_ZONE: readonly StyleClimate[] = PASTA.pastaLabels.map(
	(label) =>
		CLIMATE_CODES.find(([code]) => code.test(label))?.[1] ?? "temperate",
)

const CLIMATE_STYLES: Record<StyleClimate, readonly SettlementStyle[]> = {
	rainforest: ["stilted", "pyramid", "thatched", "polynesian"],
	savanna: ["thatched", "mudbrick", "indic"],
	subtropical: ["pagoda", "indic", "stilted", "japanese", "andean"],
	mediterranean: ["mediterranean", "domed", "pyramid", "rockcut"],
	temperate: ["gabled", "pagoda", "mediterranean", "japanese"],
	boreal: ["onion", "gabled", "lodge", "norse"],
	steppe: ["yurt", "domed", "lodge", "tibetan", "pueblo", "rockcut", "andean"],
	desert: ["domed", "mudbrick", "pueblo", "rockcut", "towerhouse"],
	polar: ["lodge", "yurt", "tibetan", "arctic"],
}

/** Climates close enough that people keep building the same way across them. */
const NEAR_CLIMATES: readonly (readonly [StyleClimate, StyleClimate])[] = [
	["rainforest", "savanna"],
	["rainforest", "subtropical"],
	["savanna", "subtropical"],
	["savanna", "desert"],
	["subtropical", "mediterranean"],
	["subtropical", "temperate"],
	["mediterranean", "temperate"],
	["mediterranean", "desert"],
	["temperate", "boreal"],
	["boreal", "polar"],
	["steppe", "desert"],
]

/** Styles that look at home side by side. */
const RELATED_STYLES: readonly (readonly [SettlementStyle, SettlementStyle])[] =
	[
		["gabled", "mediterranean"],
		["gabled", "norse"],
		["gabled", "onion"],
		["norse", "onion"],
		["norse", "lodge"],
		["onion", "yurt"],
		["mediterranean", "domed"],
		["domed", "mudbrick"],
		["domed", "indic"],
		["domed", "yurt"],
		["mudbrick", "thatched"],
		["thatched", "polynesian"],
		["thatched", "pyramid"],
		["stilted", "polynesian"],
		["stilted", "indic"],
		["stilted", "pagoda"],
		["indic", "tibetan"],
		["tibetan", "pagoda"],
		["tibetan", "yurt"],
		["pagoda", "japanese"],
		["pagoda", "yurt"],
		["yurt", "lodge"],
		["lodge", "pyramid"],
		["pueblo", "mudbrick"],
		["pueblo", "pyramid"],
		["pueblo", "lodge"],
		["rockcut", "domed"],
		["rockcut", "mediterranean"],
		["rockcut", "towerhouse"],
		["towerhouse", "domed"],
		["towerhouse", "mudbrick"],
		["andean", "pyramid"],
		["andean", "tibetan"],
		["andean", "pueblo"],
		["arctic", "lodge"],
		["arctic", "norse"],
		["arctic", "yurt"],
	]

const pairKeys = (pairs: readonly (readonly [string, string])[]) =>
	new Set(pairs.flatMap(([a, b]) => [`${a} ${b}`, `${b} ${a}`]))
const nearClimates = pairKeys(NEAR_CLIMATES)
const relatedStyles = pairKeys(RELATED_STYLES)

const NEAR_FIT = 0.4
/** Snow houses were made for the ice alone, and suit it better than what is brought there. */
const ICE_FIT = 1.6
/** Styles cut into cliffs or stepped up slopes, and how they fare from level land to highland. */
const HIGHLAND_STYLES: ReadonlySet<SettlementStyle> = new Set([
	"rockcut",
	"andean",
])
const FOOTING = { level: 0.4, high: 2 }

const climateOfZone = (zone: number): StyleClimate => CLIMATE_OF_ZONE[zone]

const isNear = ({ a, b }: ClimatePair): boolean => nearClimates.has(`${a} ${b}`)

const isRelated = ({ a, b }: StylePair): boolean =>
	relatedStyles.has(`${a} ${b}`)

/** How well a style suits a climate: 1 at home, less in a near climate, 0 out of place. Snow houses stand only on the ice, where nothing from milder country lasts. */
function fit({ style, climate }: FitParams): number {
	if (style === "arctic") return climate === "polar" ? ICE_FIT : 0
	if (CLIMATE_STYLES[climate].includes(style)) return 1
	if (climate === "polar") return 0
	const climates = Object.keys(CLIMATE_STYLES) as StyleClimate[]
	return climates.some(
		(other) =>
			isNear({ a: climate, b: other }) && CLIMATE_STYLES[other].includes(style),
	)
		? NEAR_FIT
		: 0
}

/** How much better or worse the lie of the land makes a style's fit. */
const footing = ({ style, highland }: FootingParams): number =>
	HIGHLAND_STYLES.has(style)
		? FOOTING.level + (FOOTING.high - FOOTING.level) * highland
		: 1

export const STYLE_AFFINITY = {
	climateOfZone,
	fit,
	footing,
	isNear,
	isRelated,
}
