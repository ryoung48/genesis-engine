import { BUILDING_REGIONS } from "@/ui/genesis/shared/settlement-styles/building-regions"
import type {
	SettlementStyle,
	SettlementStylesParams,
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
		"canaanite",
	],
	onion: ["east_slavic"],
	domed: ["turko_semitic", "israeli_group", "iranian", "oghuz"],
	mudbrick: ["mande", "sahelian", "mesopotamian"],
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
		"otomanguean",
		"chibchan",
	],
	lodge: [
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
	pueblo: ["sonoran"],
	rockcut: ["caucasian"],
	towerhouse: ["maghrebi"],
	andean: ["andean_group"],
	arctic: ["eskaleut"],
}

const styleOfHeritage: ReadonlyMap<string, SettlementStyle> = new Map(
	(Object.keys(EARTH_HERITAGES) as SettlementStyle[]).flatMap((style) =>
		EARTH_HERITAGES[style].map((id) => [id, style] as const),
	),
)

/** The architecture of a province's towns, which follows the heritage of its culture. */
function styleOf({
	world,
	frame,
	heritageByCulture,
}: SettlementStylesParams): (province: number) => SettlementStyle {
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

/** The style of every province of a world. */
function byProvince(params: SettlementStylesParams): SettlementStyle[] {
	const { count = 0 } = params.world.provinces ?? {}
	const style = styleOf(params)
	return Array.from({ length: count }, (_, p) => style(p))
}

export const SETTLEMENT_STYLES = { byProvince }
