import type { TownPath } from "@/ui/genesis/renderer/settlement-sprawl/layout/plane/types"
import { SCENE_SKETCH } from "@/ui/genesis/renderer/settlement-sprawl/waymarks/scenes/sketch"
import type { Scene } from "@/ui/genesis/renderer/settlement-sprawl/waymarks/scenes/types"
import type { CampLand } from "@/ui/genesis/renderer/settlement-sprawl/waymarks/types"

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

/** Camps keep no rows: a few homes around a fire, with what the land gives them. */
const CAMPS: Record<CampLand, readonly Scene[]> = {
	desert: [
		scene({
			width: 2.4,
			height: 1.3,
			props: [
				["blackTent", 0.95, -0.55, 0.7],
				["blackTent", 0.85, 0.5, 0.6],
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
				["blackTent", 1, 0.2, 0.55],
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
				["felt", 0.76, -0.35, 0.85],
				["felt", 0.7, 0.55, 0.65],
				["felt", 0.66, -0.75, 0.3],
				["campfire", 0.34, 0.02, 0.4],
				["horse", 0.55, 0.65, 0.05],
				["horse", 0.5, 0.15, 0],
			],
		}),
		scene({
			width: 2.3,
			height: 1.2,
			props: [
				["felt", 0.8, -0.6, 0.55],
				["felt", 0.68, 0.15, 0.7],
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
				["roundHut", 0.68, -0.85, 0.75],
				["roundHut", 0.72, -0.15, 0.9],
				["roundHut", 0.64, -0.6, 0.2],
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
				["roundHut", 0.72, -0.5, 0.8],
				["roundHut", 0.66, 0.4, 0.85],
				["roundHut", 0.68, 0.75, 0.25],
				["roundHut", 0.62, -0.75, 0.2],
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
				["leafHut", 0.85, -0.25, 0.75],
				["leafHut", 0.75, 0.6, 0.45],
				["leafHut", 0.72, -0.65, 0.1],
				["campfire", 0.32, 0.05, 0.3],
				["palm", 0.75, 0.95, 0.05],
			],
		}),
		scene({
			width: 2,
			height: 1.2,
			props: [
				["leafHut", 1.05, -0.2, 0.55],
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
				["wigwam", 0.75, -0.2, 0.7],
				["wigwam", 0.68, 0.6, 0.45],
				["wigwam", 0.62, -0.65, 0.12],
				["campfire", 0.32, 0, 0.28],
				["hideRack", 0.45, 0.55, 0],
			],
		}),
		scene({
			width: 2,
			height: 1.2,
			props: [
				["wigwam", 0.8, -0.35, 0.6],
				["wigwam", 0.7, 0.5, 0.5],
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
				["tipi", 0.72, -0.5, 0.7],
				["tipi", 0.82, 0.2, 0.6],
				["tipi", 0.6, 0.75, 0.25],
				["campfire", 0.32, -0.15, 0.2],
				["hideRack", 0.48, -0.75, 0.05],
			],
		}),
		scene({
			width: 2,
			height: 1.2,
			props: [
				["tipi", 0.85, -0.35, 0.55],
				["tipi", 0.7, 0.45, 0.65],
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
				["tipi", 0.76, -0.55, 0.65],
				["tipi", 0.68, 0.15, 0.75],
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
				["felt", 0.68, -0.6, 0.55],
				["tipi", 0.75, 0.25, 0.6],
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
				["snowHouse", 0.78, -0.45, 0.6],
				["snowHouse", 0.65, 0.45, 0.65],
				["snowHouse", 0.6, 0.75, 0.15],
				["sledge", 0.52, -0.55, 0.05],
				["fishRack", 0.45, 0.1, 0.1],
			],
		}),
		scene({
			width: 2,
			height: 1.1,
			props: [
				["snowHouse", 0.85, -0.25, 0.45],
				["snowHouse", 0.65, 0.6, 0.35],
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
				["stoneShelter", 0.75, -0.75, 0.7],
				["stoneShelter", 0.65, 0.05, 0.75],
				["goat", 0.4, 0.65, 0.25],
				["goat", 0.36, 0.95, 0.35],
				["campfire", 0.32, -0.25, 0.25],
				["tent", 0.55, -0.85, 0.05],
			],
			walls: [fold(0.75)],
		}),
		scene({
			width: 2,
			height: 1.2,
			props: [
				["stoneShelter", 0.85, -0.35, 0.55],
				["stoneShelter", 0.65, 0.55, 0.45],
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
				["reedHouse", 0.8, -0.45, 0.6],
				["reedHouse", 0.68, 0.4, 0.65],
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
				["reedHouse", 0.9, -0.15, 0.55],
				["reedHouse", 0.62, 0.65, 0.3],
				["fishRack", 0.5, -0.45, 0.02],
				["beachedBoat", 0.55, 0.35, 0],
			],
		}),
	],
}

export const CAMP_SCENES = { of: (land: CampLand) => CAMPS[land] }
