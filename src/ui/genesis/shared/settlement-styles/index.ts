import { BUILDING_REGIONS } from "@/ui/genesis/shared/settlement-styles/building-regions"
import type {
	ProvinceStylesParams,
	SettlementLook,
	SettlementLooksParams,
	SettlementStyle,
} from "@/ui/genesis/shared/settlement-styles/types"

const DEFAULT_STYLE: SettlementStyle = "gabled"

const EARTH_HERITAGES: Record<SettlementStyle, readonly string[]> = {
	gabled: [
		"germanic",
		"british",
		"gaelic",
		"celtic",
		"french",
		"finno_ugric",
		"west_slavic",
		"baltic",
		"carpathian",
		"oghur",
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
	pagoda: ["east_asian", "korean_g"],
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
	],
	yurt: ["mongolic", "altaic", "evenks", "tartar"],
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
	norse: ["scandinavian"],
	japanese: ["japanese_g"],
	tibetan: ["tibetan_group"],
	polynesian: ["pacific"],
}

const styleOfHeritage: ReadonlyMap<string, SettlementStyle> = new Map(
	(Object.keys(EARTH_HERITAGES) as SettlementStyle[]).flatMap((style) =>
		EARTH_HERITAGES[style].map((id) => [id, style] as const),
	),
)

function provinceStyles({
	world,
	frame,
	heritageByCulture,
}: ProvinceStylesParams): (province: number) => SettlementStyle {
	if (world.isEarthImport) {
		if (!frame || !heritageByCulture) return () => DEFAULT_STYLE
		const styles = frame.cultures.map(({ key }) =>
			styleOfHeritage.get(heritageByCulture.get(key) ?? ""),
		)
		return (p) => styles[frame.provinceCulture[p]] ?? DEFAULT_STYLE
	}
	const styles = BUILDING_REGIONS.heritageStyles(world)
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

export const SETTLEMENT_STYLES = { byProvince: provinceStyles, looks }
