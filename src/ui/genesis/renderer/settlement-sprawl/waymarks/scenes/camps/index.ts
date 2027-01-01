import type { TownPath } from "@/ui/genesis/renderer/settlement-sprawl/layout/plane/types"
import type { HouseKind } from "@/ui/genesis/renderer/settlement-sprawl/layout/types"
import { SCENE_SKETCH } from "@/ui/genesis/renderer/settlement-sprawl/waymarks/scenes/sketch"
import type {
	CampParams,
	Scene,
} from "@/ui/genesis/renderer/settlement-sprawl/waymarks/scenes/types"
import type { CampLand } from "@/ui/genesis/renderer/settlement-sprawl/waymarks/types"
import type { SettlementStyle } from "@/ui/genesis/shared/settlement-styles/types"

const { of: scene } = SCENE_SKETCH

/** A fold for the herds beside a camp. */
const fold = (x: number): TownPath => [
	[x - 0.45, 0.1],
	[x + 0.1, 0.02],
	[x + 0.45, 0.25],
	[x + 0.35, 0.6],
	[x - 0.2, 0.68],
	[x - 0.48, 0.45],
]

/** Camps keep no rows: a few homes around a fire, with what the land gives around them. */
const CAMPS: Record<CampLand, readonly Scene[]> = {
	desert: [
		scene({
			width: 2.4,
			height: 1.3,
			props: [
				["campHome", 0.95, -0.55, 0.7],
				["campHome", 0.85, 0.5, 0.6],
				["campfire", 0.34, -0.05, 0.35],
				["camel", 0.62, 0.8, 0.05],
				["camel", 0.55, -0.7, 0.05],
			],
		}),
		scene({
			width: 2.2,
			height: 1.2,
			props: [
				["palm", 0.9, -0.75, 0.55],
				["campHome", 1, 0.2, 0.55],
				["well", 0.4, -0.5, 0.1],
				["camel", 0.6, 0.65, 0.02],
			],
		}),
	],
	steppe: [
		scene({
			width: 2.4,
			height: 1.4,
			props: [
				["campHome", 0.76, -0.35, 0.85],
				["campHome", 0.7, 0.55, 0.65],
				["campHome", 0.66, -0.75, 0.3],
				["campfire", 0.34, 0.02, 0.4],
				["horse", 0.55, 0.65, 0.05],
				["horse", 0.5, 0.15, 0],
			],
		}),
		scene({
			width: 2.3,
			height: 1.2,
			props: [
				["campHome", 0.8, -0.6, 0.55],
				["campHome", 0.68, 0.15, 0.7],
				["wagon", 0.55, -0.4, 0.05],
				["horse", 0.55, 0.75, 0.3],
				["cattle", 0.55, 0.35, 0],
			],
		}),
	],
	savanna: [
		scene({
			width: 2.5,
			height: 1.4,
			props: [
				["campHome", 0.68, -0.85, 0.75],
				["campHome", 0.72, -0.15, 0.9],
				["campHome", 0.64, -0.6, 0.2],
				["cattle", 0.52, 0.65, 0.3],
				["cattle", 0.48, 0.95, 0.12],
				["campfire", 0.32, -0.15, 0.4],
			],
			walls: [fold(0.75)],
		}),
		scene({
			width: 2.3,
			height: 1.4,
			props: [
				["campHome", 0.72, -0.5, 0.8],
				["campHome", 0.66, 0.4, 0.85],
				["campHome", 0.68, 0.75, 0.25],
				["campHome", 0.62, -0.75, 0.2],
				["campfire", 0.36, 0, 0.35],
			],
		}),
	],
	jungle: [
		scene({
			width: 2.3,
			height: 1.4,
			props: [
				["palm", 0.85, -0.85, 0.7],
				["campHome", 0.85, -0.25, 0.75],
				["campHome", 0.75, 0.6, 0.45],
				["campHome", 0.72, -0.65, 0.1],
				["campfire", 0.32, 0.05, 0.3],
				["palm", 0.75, 0.95, 0.05],
			],
		}),
		scene({
			width: 2,
			height: 1.2,
			props: [
				["campHome", 1.05, -0.2, 0.55],
				["palm", 0.9, 0.7, 0.35],
				["hideRack", 0.45, -0.6, 0.05],
				["campfire", 0.32, 0.15, 0.1],
			],
		}),
	],
	woods: [
		scene({
			width: 2.3,
			height: 1.3,
			props: [
				["tree", 0.75, -0.8, 0.65],
				["campHome", 0.75, -0.2, 0.7],
				["campHome", 0.68, 0.6, 0.45],
				["campHome", 0.62, -0.65, 0.12],
				["campfire", 0.32, 0, 0.28],
				["hideRack", 0.45, 0.55, 0],
			],
		}),
		scene({
			width: 2,
			height: 1.2,
			props: [
				["campHome", 0.8, -0.35, 0.6],
				["campHome", 0.7, 0.5, 0.5],
				["tree", 0.7, 0.85, 0.1],
				["campfire", 0.34, -0.05, 0.15],
				["fishRack", 0.5, -0.65, 0.05],
			],
		}),
	],
	taiga: [
		scene({
			width: 2.2,
			height: 1.3,
			props: [
				["campHome", 0.72, -0.5, 0.7],
				["campHome", 0.82, 0.2, 0.6],
				["campHome", 0.6, 0.75, 0.25],
				["campfire", 0.32, -0.15, 0.2],
				["hideRack", 0.48, -0.75, 0.05],
			],
		}),
		scene({
			width: 2,
			height: 1.2,
			props: [
				["campHome", 0.85, -0.35, 0.55],
				["campHome", 0.7, 0.45, 0.65],
				["campfire", 0.34, 0.1, 0.15],
				["logs", 0.45, -0.65, 0.05],
				["sledge", 0.5, 0.7, 0.05],
			],
		}),
	],
	tundra: [
		scene({
			width: 2.4,
			height: 1.3,
			props: [
				["campHome", 0.76, -0.55, 0.65],
				["campHome", 0.68, 0.15, 0.75],
				["reindeer", 0.55, 0.75, 0.35],
				["reindeer", 0.5, 0.35, 0.05],
				["sledge", 0.5, -0.65, 0.05],
				["campfire", 0.3, -0.1, 0.3],
			],
		}),
		scene({
			width: 2.3,
			height: 1.2,
			props: [
				["campHome", 0.68, -0.6, 0.55],
				["campHome", 0.75, 0.25, 0.6],
				["reindeer", 0.52, 0.75, 0.1],
				["hideRack", 0.45, -0.3, 0.02],
			],
		}),
	],
	ice: [
		scene({
			width: 2.2,
			height: 1.2,
			props: [
				["campHome", 0.78, -0.45, 0.6],
				["campHome", 0.65, 0.45, 0.65],
				["campHome", 0.6, 0.75, 0.15],
				["sledge", 0.52, -0.55, 0.05],
				["fishRack", 0.45, 0.1, 0.1],
			],
		}),
		scene({
			width: 2,
			height: 1.1,
			props: [
				["campHome", 0.85, -0.25, 0.45],
				["campHome", 0.65, 0.6, 0.35],
				["sledge", 0.5, -0.5, 0.02],
				["campfire", 0.3, 0.2, 0.08],
			],
		}),
	],
	highland: [
		scene({
			width: 2.5,
			height: 1.3,
			props: [
				["campHome", 0.75, -0.75, 0.7],
				["campHome", 0.65, 0.05, 0.75],
				["goat", 0.4, 0.65, 0.25],
				["goat", 0.36, 0.95, 0.35],
				["campfire", 0.32, -0.25, 0.25],
				["campHome", 0.55, -0.85, 0.05],
			],
			walls: [fold(0.75)],
		}),
		scene({
			width: 2,
			height: 1.2,
			props: [
				["campHome", 0.85, -0.35, 0.55],
				["campHome", 0.65, 0.55, 0.45],
				["campfire", 0.34, 0.05, 0.15],
				["goat", 0.4, -0.6, 0.02],
				["hideRack", 0.42, 0.65, 0],
			],
		}),
	],
	marsh: [
		scene({
			width: 2.3,
			height: 1.2,
			props: [
				["campHome", 0.8, -0.45, 0.6],
				["campHome", 0.68, 0.4, 0.65],
				["reeds", 0.55, 0.9, 0.35],
				["beachedBoat", 0.62, 0.35, 0.02],
				["reeds", 0.5, -0.85, 0.1],
				["campfire", 0.3, -0.2, 0.2],
			],
		}),
		scene({
			width: 2.1,
			height: 1.2,
			props: [
				["reeds", 0.6, -0.8, 0.5],
				["campHome", 0.9, -0.15, 0.55],
				["campHome", 0.62, 0.65, 0.3],
				["fishRack", 0.5, -0.45, 0.02],
				["beachedBoat", 0.55, 0.35, 0],
			],
		}),
	],
}

/** The home that the people of each style put up away from their towns. */
const HOMES: Record<SettlementStyle, HouseKind> = {
	gabled: "aFrame",
	mediterranean: "beehiveHut",
	onion: "dugout",
	domed: "blackTent",
	mudbrick: "matTent",
	thatched: "roundHut",
	pagoda: "ridgeHut",
	indic: "barrelTent",
	stilted: "leafHut",
	yurt: "felt",
	pyramid: "palapa",
	lodge: "tipi",
	norse: "booth",
	japanese: "pitHouse",
	tibetan: "yakTent",
	polynesian: "fale",
	pueblo: "ramada",
	towerhouse: "ridgeTent",
	andean: "stoneShelter",
	arctic: "tipi",
}
/** Where the land leaves a people to build something else. */
const LAND_HOMES: Partial<
	Record<CampLand, Partial<Record<SettlementStyle, HouseKind>>>
> = {
	woods: { lodge: "wigwam" },
	taiga: { lodge: "wigwam" },
	marsh: { mudbrick: "reedHouse" },
}
/** Foragers move on often, so they put up what is quick to raise from what the land gives. */
const SHELTERS: Record<Exclude<CampLand, "ice">, HouseKind> = {
	desert: "windbreak",
	steppe: "windbreak",
	savanna: "brushHut",
	jungle: "leanTo",
	woods: "leanTo",
	taiga: "leanTo",
	tundra: "windbreak",
	highland: "windbreak",
	marsh: "brushHut",
}
/** Peoples whose own home already moves with them. */
const PORTABLE: ReadonlySet<SettlementStyle> = new Set(["lodge", "arctic"])

function homeOf({ land, style, way }: CampParams): HouseKind {
	if (land === "ice") return "snowHouse"
	if (way === "forage" && !PORTABLE.has(style)) return SHELTERS[land]
	return LAND_HOMES[land]?.[style] ?? HOMES[style]
}

/** Beasts and gear that only herders keep. */
const HERDERS_ONLY: ReadonlySet<HouseKind> = new Set([
	"horse",
	"camel",
	"cattle",
	"goat",
	"llama",
	"reindeer",
	"wagon",
	"well",
])
/** Peoples who had no riding or herding beasts from the old world. */
const UNHERDED: ReadonlySet<SettlementStyle> = new Set([
	"lodge",
	"pyramid",
	"pueblo",
	"andean",
	"polynesian",
	"arctic",
])
const BEASTS: ReadonlySet<HouseKind> = new Set([
	"horse",
	"camel",
	"cattle",
	"goat",
])

/** What stands where herders would keep their first beast. */
function instead({ land, way }: Pick<CampParams, "land" | "way">): HouseKind {
	if (way === "farm") return "garden"
	return land === "marsh" || land === "ice" ? "fishRack" : "hideRack"
}

function of({ land, style, way }: CampParams): readonly Scene[] {
	const home = homeOf({ land, style, way })
	const herding = way === "herd"
	return CAMPS[land].map((camp) => {
		const props = camp.props.flatMap((prop) => {
			if (prop.kind === "campHome") return [{ ...prop, kind: home }]
			if (!UNHERDED.has(style) || !BEASTS.has(prop.kind)) return [prop]
			return style === "andean" ? [{ ...prop, kind: "llama" as const }] : []
		})
		if (herding)
			return { ...camp, walls: UNHERDED.has(style) ? [] : camp.walls, props }
		const first = camp.props.find(({ kind }) => HERDERS_ONLY.has(kind))
		const kept = props.filter(({ kind }) => !HERDERS_ONLY.has(kind))
		return {
			...camp,
			walls: [],
			props: first
				? [...kept, { ...first, kind: instead({ land, way }), size: 0.5 }]
				: kept,
		}
	})
}

export const CAMP_SCENES = { of }
