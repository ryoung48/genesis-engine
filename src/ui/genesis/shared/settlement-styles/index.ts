import { PASTA } from "@/model/climate/classification/pasta"
import { HASH } from "@/model/shared/random/hash"
import type { SerializedGenesisWorld } from "@/model/worker-protocol/types"
import type {
	EarthStyleParams,
	ProvinceStylesParams,
	SettlementLook,
	SettlementLooksParams,
	SettlementStyle,
	StyleClimate,
} from "@/ui/genesis/shared/settlement-styles/types"

const DEFAULT_STYLE: SettlementStyle = "gabled"

const EARTH_HERITAGES: Record<SettlementStyle, readonly string[]> = {
	gabled: [
		"germanic",
		"scandinavian",
		"british",
		"gaelic",
		"celtic",
		"french",
		"finno_ugric",
		"west_slavic",
		"baltic",
		"carpathian",
	],
	mediterranean: [
		"latin",
		"iberian",
		"basque_group",
		"south_slavic",
		"byzantine",
		"western_balkan",
		"caucasian",
		"canaanite",
	],
	onion: ["east_slavic"],
	domed: ["turko_semitic", "israeli_group", "maghrebi", "iranian", "oghuz"],
	mudbrick: ["mande", "sahelian", "mesopotamian", "sonoran"],
	thatched: [
		"west_african",
		"southern_african",
		"kongo_group",
		"great_lakes_group",
		"african",
		"cushitic",
		"nilotic",
		"khoisan",
		"je_tupi",
		"je",
		"maranon",
		"mataco",
		"araucanian",
		"carribean",
		"aboriginal_australian",
	],
	pagoda: ["east_asian", "korean_g", "japanese_g", "tibetan_group"],
	indic: [
		"eastern_aryan",
		"hindusthani",
		"central_indic",
		"western_aryan",
		"dravidian",
	],
	stilted: [
		"southeastasian_group",
		"malay",
		"filipino_group",
		"thai_group",
		"burman",
		"pacific",
	],
	yurt: ["oghur", "mongolic", "altaic", "evenks", "tartar"],
	pyramid: [
		"central_american",
		"aridoamerican",
		"maya",
		"andean_group",
		"otomanguean",
		"chibchan",
	],
	lodge: [
		"eskaleut",
		"central_algonquian",
		"plains_algonquian",
		"eastern_algonquian",
		"iroquoian",
		"siouan",
		"caddoan",
		"muskogean",
		"apachean",
		"na_dene",
		"penutian",
	],
}

/** Cultures that build unlike the rest of their heritage. */
const EARTH_CULTURES: Partial<Record<SettlementStyle, readonly string[]>> = {
	gabled: ["hungarian", "transylvanian"],
	onion: ["bulgarian", "serbian"],
	domed: [
		"bactrian",
		"uzbehk",
		"uyghur",
		"crimean",
		"kazani",
		"swahili",
		"somali",
		"harari",
		"beja",
		"panjabi",
		"sindhi",
		"kashmiri",
	],
	mudbrick: ["old_egyptian", "nubian", "kushite", "tuareg", "saidi"],
	thatched: ["ainu", "emishi", "madagasque", "papuan"],
	pagoda: ["manchu", "vietnamese"],
	yurt: [
		"bedouin_arabic",
		"turkmeni",
		"pecheneg",
		"alan",
		"sarmatian",
		"scythian",
		"saka",
		"samoyed",
		"selkup",
		"ostyaki",
	],
	lodge: ["sapmi", "shoshone", "kiowa"],
}

function invert(
	table: Partial<Record<SettlementStyle, readonly string[]>>,
): ReadonlyMap<string, SettlementStyle> {
	return new Map(
		(Object.keys(table) as SettlementStyle[]).flatMap((style) =>
			(table[style] ?? []).map((id) => [id, style] as const),
		),
	)
}

const styleOfHeritage = invert(EARTH_HERITAGES)
const styleOfCulture = invert(EARTH_CULTURES)

function earthStyle({
	culture,
	heritageByCulture,
}: EarthStyleParams): SettlementStyle {
	return (
		styleOfCulture.get(culture) ??
		styleOfHeritage.get(heritageByCulture.get(culture) ?? "") ??
		DEFAULT_STYLE
	)
}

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
	rainforest: ["stilted", "pyramid", "thatched"],
	savanna: ["thatched", "mudbrick", "indic"],
	subtropical: ["pagoda", "indic", "stilted"],
	mediterranean: ["mediterranean", "domed", "pyramid"],
	temperate: ["gabled", "pagoda", "mediterranean"],
	boreal: ["onion", "gabled", "lodge"],
	steppe: ["yurt", "domed", "lodge"],
	desert: ["domed", "mudbrick"],
	polar: ["lodge", "yurt"],
}

const STYLE_SALT = 7_411

/** Each heritage builds for the climate most of its provinces have, in one of the styles that suit it. */
function heritageStyles(world: SerializedGenesisWorld): SettlementStyle[] {
	const { cultures, heritages, provinces, pastaClimate } = world
	if (!cultures || !heritages || !provinces) return []
	const tallies = Array.from(
		{ length: heritages.count },
		() => new Map<StyleClimate, number>(),
	)
	for (let p = 0; p < provinces.count; p++) {
		const tally = tallies[heritages.assignment[cultures.assignment[p]]]
		if (!tally) continue
		const climate = CLIMATE_OF_ZONE[pastaClimate[provinces.seeds[p]]]
		tally.set(climate, (tally.get(climate) ?? 0) + 1)
	}
	return tallies.map((tally, heritage) => {
		const [main] = [...tally].sort((a, b) => b[1] - a[1])
		if (!main) return DEFAULT_STYLE
		const choices = CLIMATE_STYLES[main[0]]
		const roll = HASH.unit({
			seed: world.params?.seed ?? 0,
			channel: heritage,
			salt: STYLE_SALT,
		})
		return choices[Math.floor(roll * choices.length)]
	})
}

function provinceStyles({
	world,
	frame,
	heritageByCulture,
}: ProvinceStylesParams): (province: number) => SettlementStyle {
	if (world.isEarthImport) {
		if (!frame || !heritageByCulture) return () => DEFAULT_STYLE
		const styles = frame.cultures.map(({ key }) =>
			earthStyle({ culture: key, heritageByCulture }),
		)
		return (p) => styles[frame.provinceCulture[p]] ?? DEFAULT_STYLE
	}
	const styles = heritageStyles(world)
	const cultureOf = frame?.provinceCulture ?? world.cultures?.assignment
	return (p) =>
		styles[world.heritages?.assignment[cultureOf?.[p] ?? -1] ?? -1] ??
		DEFAULT_STYLE
}

const WALLED_FROM = { town: 12_000, capital: 5_000 }

function looks({
	population,
	capitals,
	...source
}: SettlementLooksParams): SettlementLook[] {
	const styleOf = provinceStyles(source)
	return Array.from(population, (people, p) => ({
		style: styleOf(p),
		walled: people >= WALLED_FROM[capitals.has(p) ? "capital" : "town"],
	}))
}

export const SETTLEMENT_STYLES = { looks }
