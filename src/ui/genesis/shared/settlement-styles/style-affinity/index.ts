import { PASTA } from "@/model/climate/classification/pasta"
import type {
	ClimatePair,
	FitParams,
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
	subtropical: ["pagoda", "indic", "stilted", "japanese"],
	mediterranean: ["mediterranean", "domed", "pyramid"],
	temperate: ["gabled", "pagoda", "mediterranean", "japanese"],
	boreal: ["onion", "gabled", "lodge", "norse"],
	steppe: ["yurt", "domed", "lodge", "tibetan"],
	desert: ["domed", "mudbrick"],
	polar: ["lodge", "yurt", "tibetan"],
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
	]

const pairKeys = (pairs: readonly (readonly [string, string])[]) =>
	new Set(pairs.flatMap(([a, b]) => [`${a} ${b}`, `${b} ${a}`]))
const nearClimates = pairKeys(NEAR_CLIMATES)
const relatedStyles = pairKeys(RELATED_STYLES)

const NEAR_FIT = 0.4

const climateOfZone = (zone: number): StyleClimate => CLIMATE_OF_ZONE[zone]

const isNear = ({ a, b }: ClimatePair): boolean => nearClimates.has(`${a} ${b}`)

const isRelated = ({ a, b }: StylePair): boolean =>
	relatedStyles.has(`${a} ${b}`)

/** How well a style suits a climate: 1 at home, less in a near climate, 0 out of place. */
function fit({ style, climate }: FitParams): number {
	if (CLIMATE_STYLES[climate].includes(style)) return 1
	const climates = Object.keys(CLIMATE_STYLES) as StyleClimate[]
	return climates.some(
		(other) =>
			isNear({ a: climate, b: other }) && CLIMATE_STYLES[other].includes(style),
	)
		? NEAR_FIT
		: 0
}

export const STYLE_AFFINITY = { climateOfZone, fit, isNear, isRelated }
