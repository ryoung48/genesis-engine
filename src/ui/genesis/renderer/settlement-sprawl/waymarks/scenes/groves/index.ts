import { SCENE_SKETCH } from "@/ui/genesis/renderer/settlement-sprawl/waymarks/scenes/sketch"
import type {
	Scene,
	SceneSketch,
} from "@/ui/genesis/renderer/settlement-sprawl/waymarks/scenes/types"

const { of: sketch } = SCENE_SKETCH

/** Draws a scene larger all round, so that it holds its own among the wild trees. */
const grown =
	(by: number) =>
	({ props, width, height }: SceneSketch): Scene =>
		sketch({
			width: width * by,
			height: height * by,
			props: props.map(([kind, size, x, y]) => [
				kind,
				size * by,
				x * by,
				y * by,
			]),
		})
const stand = grown(1.35)
const grove = grown(1.7)

/** Ground that loggers have cleared: stumps, fallen trunks and the odd tree left dead. */
const FELLED = [
	stand({
		width: 3.4,
		height: 2,
		props: [
			["snag", 0.8, -0.9, 1.35],
			["stubs", 0.72, 0.1, 1.45],
			["stubs", 0.62, 1.15, 1.25],
			["felledTrunk", 0.74, -0.25, 0.9],
			["stubs", 0.7, -1.25, 0.75],
			["stubs", 0.66, 0.65, 0.65],
			["snag", 0.6, 1.4, 0.4],
			["stubs", 0.72, -0.6, 0.15],
			["logs", 0.55, 0.35, 0.05],
		],
	}),
	stand({
		width: 3.2,
		height: 2.1,
		props: [
			["stubs", 0.66, -0.8, 1.55],
			["snag", 0.9, 0.35, 1.4],
			["stubs", 0.7, 1.15, 1.05],
			["stubs", 0.74, -1.15, 0.9],
			["felledTrunk", 0.8, 0.25, 0.75],
			["stubs", 0.62, -0.4, 0.45],
			["felledTrunk", 0.6, -1.05, 0.1],
			["stubs", 0.72, 0.9, 0.1],
		],
	}),
	stand({
		width: 3.6,
		height: 1.7,
		props: [
			["stubs", 0.7, -1.35, 1.05],
			["stubs", 0.62, -0.45, 1.15],
			["snag", 0.7, 0.4, 1],
			["stubs", 0.68, 1.3, 0.95],
			["felledTrunk", 0.72, -0.95, 0.35],
			["stubs", 0.74, 0.1, 0.25],
			["stubs", 0.66, 1.05, 0.15],
		],
	}),
]

/** A ring of dead and twisted trees that nobody cuts. */
const CURSED = [
	grove({
		width: 3,
		height: 2.3,
		props: [
			["gnarled", 1.05, -0.35, 1.5],
			["snag", 0.85, 0.75, 1.55],
			["gnarled", 0.9, -1.1, 0.9],
			["hollowOak", 1.25, 0.15, 0.65],
			["snag", 0.8, 1.15, 0.8],
			["gnarled", 0.85, -0.75, 0.1],
			["crow", 0.45, 0.65, 0.35],
			["gnarled", 0.7, 0.95, 0],
		],
	}),
	grove({
		width: 3.1,
		height: 2.2,
		props: [
			["snag", 0.9, -0.85, 1.45],
			["gnarled", 1, 0.2, 1.45],
			["gnarled", 0.85, 1.15, 1],
			["crow", 0.42, -0.35, 1],
			["monolith", 0.55, 0.05, 0.65],
			["hollowOak", 1, -1.05, 0.5],
			["snag", 0.75, 0.9, 0.2],
			["gnarled", 0.8, -0.2, 0],
		],
	}),
	grove({
		width: 2.8,
		height: 2.1,
		props: [
			["gnarled", 0.9, -0.8, 1.25],
			["hollowOak", 1.35, 0.25, 0.95],
			["snag", 0.8, 1.05, 0.85],
			["gnarled", 0.8, -0.95, 0.3],
			["snag", 0.65, -0.15, 0.15],
			["gnarled", 0.75, 0.8, 0.05],
			["crow", 0.4, 0.3, 0],
		],
	}),
]

/** Mushrooms grown as tall as trees. */
const FUNGAL = [
	grove({
		width: 3,
		height: 2.3,
		props: [
			["parasol", 1.1, -0.55, 1.4],
			["mushroom", 0.95, 0.65, 1.45],
			["mushroom", 1.25, 0.3, 0.65],
			["toadstools", 0.8, -0.95, 0.65],
			["puffballs", 0.6, 1.15, 0.45],
			["toadstools", 0.6, -0.35, 0.05],
			["parasol", 0.65, 0.85, 0],
		],
	}),
	grove({
		width: 3.1,
		height: 2.2,
		props: [
			["mushroom", 1, -0.9, 1.2],
			["toadstools", 0.9, 0.05, 1.45],
			["parasol", 1.35, 0.55, 0.75],
			["puffballs", 0.65, -0.35, 0.75],
			["mushroom", 0.75, -1.1, 0.2],
			["toadstools", 0.65, 0.2, 0.05],
			["puffballs", 0.5, 1.15, 0.1],
		],
	}),
	grove({
		width: 2.7,
		height: 2.2,
		props: [
			["toadstools", 0.8, -0.7, 1.4],
			["parasol", 0.9, 0.6, 1.35],
			["mushroom", 1.35, -0.2, 0.6],
			["mushroom", 0.7, 0.85, 0.5],
			["puffballs", 0.6, -0.95, 0.25],
			["toadstools", 0.7, 0.45, 0],
		],
	}),
]

export const GROVE_SCENES = {
	felled: FELLED,
	cursed: CURSED,
	fungal: FUNGAL,
}
