import type {
	TownPath,
	TownPoint,
} from "@/ui/genesis/renderer/settlement-sprawl/layout/plane/types"
import type { HouseKind } from "@/ui/genesis/renderer/settlement-sprawl/layout/types"
import { CAMP_SCENES } from "@/ui/genesis/renderer/settlement-sprawl/waymarks/scenes/camps"
import { SCENE_SKETCH } from "@/ui/genesis/renderer/settlement-sprawl/waymarks/scenes/sketch"
import type {
	ChoiceParams,
	Scene,
	SceneParams,
} from "@/ui/genesis/renderer/settlement-sprawl/waymarks/scenes/types"
import type { SettlementStyle } from "@/ui/genesis/shared/settlement-styles/types"

const COURT = { width: 2.7, height: 1.5 }
/** Half the opening in the near wall of a monastery. */
const DOORWAY = 0.25
const SIDE = COURT.width / 2
const { of: scene } = SCENE_SKETCH

const COURT_WALL: TownPath = [
	[DOORWAY, 0],
	[SIDE - 0.25, 0.06],
	[SIDE, 0.5],
	[SIDE - 0.12, COURT.height - 0.2],
	[0.2, COURT.height],
	[0.1 - SIDE, COURT.height - 0.12],
	[-SIDE, 0.35],
	[0.3 - SIDE, 0.04],
	[-DOORWAY, 0],
]

const MONASTERIES = [
	/** Walls around a church or temple and the homes of its monks. */
	scene({
		width: COURT.width,
		height: COURT.height,
		walls: [COURT_WALL],
		props: [
			["abbey", 1.3, -0.1, 0.48],
			["long", 0.72, 0.8, 0.74],
			["gable", 0.7, 0.78, 0.24],
			["gableLeft", 0.7, -0.87, 0.32],
		],
	}),
	/** Alone on a rock, with the homes at its foot. */
	scene({
		width: 2.2,
		height: 1.6,
		props: [
			["church", 0.9, -0.15, 0.9],
			["crag", 1.6, -0.15, 0.07],
			["gable", 0.6, 0.82, 0],
		],
	}),
	/** A bell tower and wings around a garden. */
	scene({
		width: 2.5,
		height: 1.5,
		props: [
			["abbey", 1.15, -0.3, 0.72],
			["belfry", 0.95, 0.62, 0.66],
			["long", 0.8, 0.85, 0.3],
			["garden", 0.72, -0.05, 0.14],
			["gable", 0.68, -0.9, 0.2],
		],
	}),
	/** Hermits in huts around a chapel. */
	scene({
		width: 2.3,
		height: 1.2,
		props: [
			["church", 0.85, 0, 0.5],
			["cell", 0.52, -0.78, 0.45],
			["cell", 0.52, 0.78, 0.5],
			["cell", 0.58, -0.45, 0.02],
			["cell", 0.55, 0.52, 0.04],
		],
	}),
	/** A small house of prayer under old trees. */
	scene({
		width: 2.1,
		height: 1.2,
		props: [
			["tree", 0.75, -0.75, 0.42],
			["abbey", 1.1, 0.05, 0.3],
			["tree", 0.65, 0.85, 0.3],
			["well", 0.42, -0.55, 0],
		],
	}),
]
const MINES = [
	scene({
		width: 2.8,
		height: 1.5,
		props: [
			["mine", 1.6, 0, 0.3],
			["winch", 0.95, 1.05, 0.05],
			["gable", 0.72, -1, 0],
		],
	}),
	scene({
		width: 2.5,
		height: 1.3,
		props: [
			["headframe", 1.3, -0.15, 0.3],
			["spoil", 0.95, 0.8, 0.12],
			["cart", 0.5, -0.8, 0],
		],
	}),
	scene({
		width: 2.5,
		height: 1.2,
		props: [
			["adit", 1.5, -0.25, 0.32],
			["furnace", 0.8, 0.85, 0.15],
			["cart", 0.45, 0.3, 0],
		],
	}),
	scene({
		width: 2.5,
		height: 1.3,
		props: [
			["gable", 0.68, -0.8, 0.72],
			["pit", 1.6, 0, 0.1],
			["winch", 0.85, 0.95, 0.35],
		],
	}),
]
const QUARRIES = [
	scene({
		width: 2.8,
		height: 1.4,
		props: [
			["quarry", 1.65, 0, 0.3],
			["crane", 0.95, 1.05, 0.1],
			["blocks", 0.62, -0.75, 0],
		],
	}),
	scene({
		width: 2.6,
		height: 1.4,
		props: [
			["cliff", 1.6, -0.2, 0.32],
			["drums", 0.68, 0.85, 0.1],
			["blocks", 0.55, -0.15, 0],
		],
	}),
	scene({
		width: 2.7,
		height: 1.2,
		props: [
			["gable", 0.66, -0.95, 0.65],
			["cutting", 1.6, -0.05, 0.1],
			["crane", 0.95, 0.95, 0.35],
		],
	}),
	scene({
		width: 2.4,
		height: 1.1,
		props: [
			["cliff", 1.25, 0.35, 0.3],
			["stable", 0.72, -0.7, 0.2],
			["wagon", 0.52, 0.05, 0],
		],
	}),
]
const WATCHTOWERS = [
	...(["watchtower", "lookout"] as const).flatMap((tower) => [
		scene({
			width: 1.6,
			height: 1.2,
			props: [
				[tower, 1.02, 0, 0.3],
				["knoll", 1.5, 0, 0],
			],
		}),
		/** With a hut for the guards. */
		scene({
			width: 1.5,
			height: 1.1,
			props: [
				[tower, 1.1, -0.2, 0.1],
				["gable", 0.58, 0.5, 0],
			],
		}),
	]),
	scene({
		width: 1.5,
		height: 1.6,
		props: [
			["watchtower", 0.9, 0, 0.66],
			["crag", 1.3, 0, 0],
		],
	}),
	scene({
		width: 1.6,
		height: 1.2,
		props: [
			["lookout", 1.05, -0.3, 0.2],
			["beacon", 0.66, 0.5, 0.05],
		],
	}),
	scene({
		width: 1.5,
		height: 1.1,
		props: [
			["ruin", 0.95, 0, 0.27],
			["knoll", 1.4, 0, 0],
		],
	}),
]
const CASTLES = [
	/** A keep inside a ring of walls. */
	scene({
		width: 2.7,
		height: 1.8,
		wall: "rampart",
		walls: [
			[
				[0, 0],
				[0.85, 0.12],
				[1.15, 0.68],
				[0.75, 1.2],
				[-0.1, 1.36],
				[-0.85, 1.15],
				[-1.15, 0.6],
				[-0.8, 0.1],
				[0, 0],
			],
		],
		props: [
			["turret", 0.72, 0.85, 0.12],
			["turret", 0.72, 1.15, 0.68],
			["turret", 0.72, 0.75, 1.2],
			["turret", 0.72, -0.1, 1.36],
			["turret", 0.72, -0.85, 1.15],
			["turret", 0.72, -1.15, 0.6],
			["turret", 0.72, -0.8, 0.1],
			["keep", 1.1, 0.08, 0.62],
			["gable", 0.5, -0.66, 0.6],
			["gate", 0.85, 0, -0.02],
		],
	}),
	/** A keep on a rock. */
	scene({
		width: 2.2,
		height: 1.8,
		props: [
			["keep", 0.88, -0.15, 0.9],
			["crag", 1.6, -0.15, 0.07],
			["gable", 0.58, 0.82, 0],
		],
	}),
	/** A square fort with barracks. */
	scene({
		width: 2.5,
		height: 1.5,
		wall: "rampart",
		walls: [
			[
				[-1.05, 0],
				[1.05, 0],
				[1.05, 1.1],
				[-1.05, 1.1],
				[-1.05, 0],
			],
		],
		props: [
			["turret", 0.78, -1.05, 0],
			["turret", 0.78, 1.05, 0],
			["turret", 0.78, 1.05, 1.1],
			["turret", 0.78, -1.05, 1.1],
			["long", 0.68, -0.5, 0.62],
			["tall", 0.68, 0.12, 0.7],
			["gable", 0.56, 0.62, 0.56],
			["gate", 0.85, 0, -0.02],
		],
	}),
	/** A tower on a mound, with a yard at its foot. */
	scene({
		width: COURT.width,
		height: COURT.height,
		walls: [COURT_WALL],
		props: [
			["lookout", 0.85, -0.5, 0.74],
			["knoll", 1.3, -0.5, 0.48],
			["long", 0.72, 0.6, 0.66],
			["gable", 0.58, 0.75, 0.28],
			["gableLeft", 0.55, -0.6, 0.2],
		],
	}),
	/** A tower house and its farm buildings. */
	scene({
		width: 2,
		height: 1.2,
		props: [
			["donjon", 1.25, -0.2, 0.25],
			["long", 0.68, 0.65, 0.3],
			["gable", 0.55, 0.45, 0],
		],
	}),
	/** What is left of a castle that nobody holds any more. */
	scene({
		width: 2.5,
		height: 1.5,
		walls: [
			[
				[-1, 0.1],
				[-0.4, 0],
			],
			[
				[0.45, 0],
				[0.95, 0.15],
			],
			[
				[0.1, 1.2],
				[-0.65, 1.12],
				[-1.02, 0.7],
			],
		],
		props: [
			["turret", 0.75, -1, 0.1],
			["turret", 0.75, 0.95, 0.15],
			["ruin", 1.15, 0.05, 0.5],
		],
	}),
]
const ROADHOUSES = [
	scene({
		width: 1.9,
		height: 1.1,
		props: [
			["tall", 0.85, -0.55, 0.42],
			["long", 1, 0.05, 0.25],
			["signpost", 0.72, 0.78, 0.25],
			["wagon", 0.55, -0.3, 0],
		],
	}),
	scene({
		width: 2,
		height: 1.1,
		props: [
			["tavern", 1.1, -0.4, 0.2],
			["stable", 0.78, 0.68, 0.3],
			["signpost", 0.6, 0.18, 0],
		],
	}),
	scene({
		width: 1.8,
		height: 1,
		props: [
			["tree", 0.85, -0.65, 0.3],
			["long", 1, 0.1, 0.22],
			["well", 0.42, -0.35, 0],
			["signpost", 0.6, 0.72, 0.05],
		],
	}),
	scene({
		width: 2,
		height: 1.1,
		props: [
			["stable", 0.8, 0.55, 0.52],
			["tavern", 1.05, -0.45, 0.25],
			["wagon", 0.55, 0.45, 0],
		],
	}),
]
const CARAVANSERAIS = [
	scene({
		width: 1.5,
		height: 0.9,
		props: [
			["caravanserai", 1.4, 0, 0.25],
			["wagon", 0.55, 0.55, 0],
		],
	}),
	scene({
		width: 1.9,
		height: 1,
		props: [
			["khan", 1.4, -0.2, 0.22],
			["tent", 0.5, 0.75, 0.15],
			["tent", 0.45, 0.5, 0],
		],
	}),
	scene({
		width: 1.9,
		height: 1,
		props: [
			["khan", 1.35, 0.1, 0.25],
			["well", 0.42, -0.72, 0.1],
			["wagon", 0.5, -0.3, 0],
		],
	}),
	scene({
		width: 2,
		height: 0.9,
		props: [
			["caravanserai", 1.3, 0.25, 0.2],
			["stable", 0.68, -0.7, 0.1],
		],
	}),
]
const MOUNDS = [
	scene({
		width: 2.4,
		height: 1,
		props: [
			["mound", 0.9, -0.85, 0.45],
			["mound", 0.75, 0.8, 0.5],
			["barrow", 1.15, 0, 0],
		],
	}),
	scene({
		width: 2.2,
		height: 0.9,
		props: [
			["longBarrow", 1.5, -0.15, 0.1],
			["mound", 0.62, 0.8, 0.45],
		],
	}),
	scene({
		width: 2,
		height: 1,
		props: [
			["cairn", 0.7, -0.65, 0.42],
			["cairn", 1.1, 0.15, 0],
		],
	}),
	scene({
		width: 1.9,
		height: 1,
		props: [["ringMound", 1.5, 0, 0.05]],
	}),
	scene({
		width: 2.5,
		height: 1,
		props: [
			["mound", 0.65, 0.75, 0.6],
			["mound", 0.85, 0.2, 0.32],
			["mound", 1.05, -0.5, 0],
			["menhirs", 0.45, 0.7, 0.05],
		],
	}),
]
const VILLAGES = [
	/** Homes and a place of prayer along a lane, with fields behind. */
	scene({
		width: 3.3,
		height: 1.9,
		props: [
			["field", 1.3, 0.55, 1.3],
			["orchard", 1.3, -0.35, 1.3],
			["church", 0.85, -0.05, 0.72],
			["gable", 0.74, -1.2, 0.72],
			["gableLeft", 0.74, 0.75, 0.66],
			["long", 0.8, -0.95, 0.12],
			["gable", 0.74, -0.2, 0],
			["gableLeft", 0.72, 0.45, 0.1],
			["gable", 0.72, 1.15, 0.2],
		],
	}),
	/** Homes around a green with a well. */
	scene({
		width: 2.6,
		height: 1.7,
		props: [
			["gable", 0.74, -0.35, 1.2],
			["long", 0.8, 0.4, 1.15],
			["gableLeft", 0.74, -0.95, 0.75],
			["gable", 0.74, 0.95, 0.65],
			["well", 0.46, 0, 0.62],
			["gable", 0.74, -0.7, 0.12],
			["gableLeft", 0.74, 0.45, 0],
		],
	}),
	/** A few farms among their fields. */
	scene({
		width: 3.2,
		height: 1.8,
		props: [
			["long", 0.8, -1, 1.05],
			["gable", 0.72, -0.35, 1.2],
			["fallow", 1.35, 0.75, 1],
			["field", 1.35, 0.35, 0.4],
			["gable", 0.74, -0.7, 0.35],
			["gableLeft", 0.72, -1.2, 0],
			["orchard", 1.3, 0.95, -0.02],
		],
	}),
	/** Herders' huts beside a fold. */
	scene({
		width: 2.7,
		height: 1.3,
		walls: [
			[
				[0.35, 0.12],
				[0.9, 0.08],
				[1.2, 0.32],
				[1.05, 0.68],
				[0.5, 0.75],
				[0.12, 0.5],
				[0.14, 0.3],
			],
		],
		props: [
			["gable", 0.72, -0.55, 0.72],
			["gableLeft", 0.72, -1.05, 0.3],
			["long", 0.76, -0.35, 0.05],
		],
	}),
	/** A hamlet under old trees. */
	scene({
		width: 2.6,
		height: 1.6,
		props: [
			["tree", 0.8, -0.75, 0.92],
			["gable", 0.74, -0.1, 0.95],
			["gableLeft", 0.74, 0.6, 0.75],
			["long", 0.78, -0.75, 0.35],
			["tree", 0.72, 1.02, 0.28],
			["gable", 0.74, 0.2, 0.08],
		],
	}),
	/** Homes around a mill, on strips of their own land. */
	scene({
		width: 3,
		height: 1.9,
		props: [
			["windmill", 0.95, 0.95, 1.05],
			["field", 1.3, 0.1, 1.15],
			["gable", 0.74, -0.85, 0.95],
			["gableLeft", 0.74, 0.55, 0.45],
			["long", 0.78, -0.25, 0.4],
			["gable", 0.74, -1, 0.1],
			["gable", 0.72, 0.15, 0],
		],
	}),
]
/** Homes at the water, whose boats and jetty are found with the place. */
const FISHERIES = [
	scene({
		width: 2.3,
		height: 1.3,
		props: [
			["gable", 0.74, -0.75, 0.75],
			["long", 0.78, 0, 0.82],
			["gableLeft", 0.74, 0.7, 0.65],
			["fishRack", 0.62, -0.5, 0.05],
			["beachedBoat", 0.66, 0.4, 0],
		],
	}),
	scene({
		width: 2.2,
		height: 1.3,
		props: [
			["gable", 0.74, -0.3, 0.8],
			["gableLeft", 0.74, 0.45, 0.72],
			["gable", 0.72, -0.75, 0.3],
			["nets", 0.66, 0.05, 0.1],
			["gable", 0.72, 0.75, 0.15],
		],
	}),
	scene({
		width: 2.6,
		height: 1.3,
		props: [
			["gable", 0.72, -0.95, 0.6],
			["gableLeft", 0.72, -0.3, 0.78],
			["church", 0.75, 0.45, 0.66],
			["beachedBoat", 0.6, -0.6, 0.08],
			["fishRack", 0.58, 0.15, 0],
			["gable", 0.72, 0.9, 0.12],
		],
	}),
	scene({
		width: 2,
		height: 1,
		props: [
			["long", 0.78, -0.3, 0.5],
			["gable", 0.72, 0.5, 0.45],
			["beachedBoat", 0.6, -0.55, 0],
			["nets", 0.56, 0.3, 0],
		],
	}),
]
/** Camps of woodcutters, in the clearings that they made. */
const LOGGERS = [
	scene({
		width: 2.3,
		height: 1.2,
		props: [
			["gable", 0.74, -0.7, 0.66],
			["long", 0.78, 0.05, 0.72],
			["logs", 0.72, 0.75, 0.35],
			["stumps", 0.52, -0.55, 0.02],
			["timberCart", 0.62, 0.2, 0],
		],
	}),
	scene({
		width: 2.3,
		height: 1.3,
		props: [
			["gable", 0.72, 0.75, 0.75],
			["sawmill", 1, -0.3, 0.42],
			["logs", 0.66, 0.7, 0.15],
			["stumps", 0.5, -0.7, 0],
		],
	}),
	scene({
		width: 2.1,
		height: 1.2,
		props: [
			["stumps", 0.5, -0.65, 0.7],
			["gable", 0.74, 0.05, 0.68],
			["gableLeft", 0.72, 0.65, 0.4],
			["logs", 0.74, -0.45, 0.08],
			["stumps", 0.46, 0.4, 0],
		],
	}),
	scene({
		width: 2.3,
		height: 1.2,
		props: [
			["tent", 0.62, -0.75, 0.6],
			["tent", 0.56, -0.2, 0.72],
			["sawmill", 0.95, 0.45, 0.35],
			["timberCart", 0.66, -0.45, 0.05],
		],
	}),
]
/** Villages on a flat hilltop, with the homes kept well inside its edges. */
const hilltops = (hill: "brow" | "terracedBrow") => [
	scene({
		width: 3.4,
		height: 2.3,
		props: [
			["church", 0.78, 0, 1.42],
			["gable", 0.61, -0.62, 1.3],
			["gableLeft", 0.61, 0.62, 1.3],
			["gable", 0.61, -0.36, 1.14],
			["long", 0.66, 0.3, 1.14],
			[hill, 3.4, 0, 0],
		],
	}),
	scene({
		width: 3.2,
		height: 2.1,
		props: [
			["gable", 0.61, -0.25, 1.2],
			["long", 0.66, 0.3, 1.2],
			["gableLeft", 0.61, -0.6, 1.04],
			["well", 0.4, 0, 1.04],
			["gable", 0.61, 0.55, 1.04],
			[hill, 3.2, 0, 0],
		],
	}),
	scene({
		width: 3,
		height: 2,
		props: [
			["long", 0.66, -0.3, 1.08],
			["gable", 0.61, 0.28, 1.1],
			["gableLeft", 0.57, -0.55, 0.96],
			["gable", 0.59, 0.05, 0.96],
			["gable", 0.57, 0.55, 0.98],
			[hill, 3, 0, 0],
		],
	}),
]
const HILL_VILLAGES = hilltops("brow")
const TERRACED_VILLAGES = hilltops("terracedBrow")

/** Cities that fell long ago. */
const RUINS = [
	/** Temples and halls around what was once a square. */
	scene({
		width: 4.4,
		height: 2.6,
		props: [
			["shell", 1.35, -0.5, 1.7],
			["colonnade", 1.2, 0.95, 1.6],
			["hollow", 0.72, -1.7, 1.35],
			["brokenArch", 1, -1.35, 0.7],
			["rubble", 0.55, 0.1, 0.95],
			["colonnade", 0.95, 1.55, 0.75],
			["hollow", 0.7, -1.75, 0.1],
			["drums", 0.62, -0.55, 0.25],
			["shell", 0.95, 0.5, 0.2],
			["rubble", 0.5, 1.6, 0.05],
		],
	}),
	/** A city inside what is left of its walls. */
	scene({
		width: 4.4,
		height: 3,
		props: [
			["brokenWall", 0.95, -1.35, 2.15],
			["ruin", 0.8, -0.4, 2.35],
			["brokenWall", 0.95, 0.6, 2.25],
			["brokenWall", 0.9, 1.55, 1.75],
			["ruin", 0.8, -1.85, 1.35],
			["shell", 1.2, 0.2, 1.35],
			["hollow", 0.7, -0.9, 1.5],
			["hollow", 0.7, 1.1, 1.1],
			["ruin", 0.8, 1.85, 0.9],
			["brokenWall", 0.9, -1.7, 0.6],
			["brokenArch", 0.9, -0.75, 0.65],
			["rubble", 0.6, 0.25, 0.75],
			["hollow", 0.72, 0.8, 0.4],
			["brokenWall", 0.9, 1.45, 0.2],
			["brokenWall", 0.95, -1, 0.05],
			["rubble", 0.5, 0.15, 0],
		],
	}),
	/** A great temple among the stumps of lesser ones. */
	scene({
		width: 4.2,
		height: 2.5,
		props: [
			["stepRuin", 1.9, -0.15, 1.15],
			["colonnade", 1, -1.5, 1],
			["stepRuin", 0.95, 1.5, 1.05],
			["rubble", 0.6, 0.9, 0.6],
			["hollow", 0.7, -1.6, 0.15],
			["drums", 0.62, -0.7, 0.35],
			["brokenArch", 0.9, 0.2, 0.15],
			["hollow", 0.7, 1.35, 0.1],
		],
	}),
	/** Walls that the woods have taken back. */
	scene({
		width: 4,
		height: 2.5,
		props: [
			["tree", 0.85, -1.1, 1.55],
			["shell", 1.2, 0, 1.45],
			["tree", 0.75, 1.15, 1.45],
			["colonnade", 1, 1.35, 0.75],
			["hollow", 0.72, -1.45, 0.85],
			["tree", 0.65, -0.3, 0.75],
			["brokenArch", 0.95, 0.4, 0.4],
			["hollow", 0.7, -0.95, 0.1],
			["tree", 0.75, 1.55, 0.05],
			["rubble", 0.55, -0.1, 0.02],
		],
	}),
]
/** Villages whose people have gone. */
const DESERTED = [
	scene({
		width: 3,
		height: 1.8,
		props: [
			["hollow", 0.74, -0.35, 1.2],
			["sagged", 0.76, 0.5, 1.1],
			["chimney", 0.7, -1.15, 0.8],
			["hollow", 0.74, 1.05, 0.55],
			["well", 0.46, 0, 0.6],
			["sagged", 0.74, -0.8, 0.15],
			["brokenFence", 0.6, 0.15, 0],
			["rubble", 0.45, 0.85, 0.05],
		],
	}),
	scene({
		width: 3.1,
		height: 1.8,
		props: [
			["fallow", 1.35, 0.6, 1.1],
			["snag", 0.75, -1.1, 1.05],
			["sagged", 0.76, -0.4, 0.9],
			["hollow", 0.74, -1.05, 0.2],
			["chimney", 0.68, 0.35, 0.4],
			["brokenFence", 0.65, 1.1, 0.35],
			["hollow", 0.74, -0.15, 0],
			["snag", 0.6, 1.15, 0],
		],
	}),
	/** The church still stands when the homes are gone. */
	scene({
		width: 2.8,
		height: 1.7,
		props: [
			["shell", 0.9, 0, 0.85],
			["chimney", 0.65, -0.95, 0.75],
			["rubble", 0.5, 0.85, 0.85],
			["hollow", 0.72, -0.75, 0.15],
			["sagged", 0.74, 0.65, 0.25],
			["brokenFence", 0.55, -0.05, 0],
		],
	}),
	scene({
		width: 2.8,
		height: 1.7,
		props: [
			["tree", 0.8, -0.8, 0.95],
			["hollow", 0.74, 0.05, 0.95],
			["tree", 0.7, 0.95, 0.85],
			["sagged", 0.76, -0.6, 0.25],
			["tree", 0.55, 0.15, 0.4],
			["hollow", 0.72, 0.75, 0.1],
			["rubble", 0.45, -0.05, 0],
		],
	}),
]
/** Ships that came to grief off the shore. */
const SHIPWRECKS = [
	scene({
		width: 2,
		height: 1,
		props: [
			["hulk", 1.25, -0.25, 0.15],
			["flotsam", 0.5, 0.68, 0.05],
		],
	}),
	scene({
		width: 2,
		height: 1,
		props: [
			["ribs", 1.15, -0.25, 0.1],
			["reef", 0.65, 0.65, 0.25],
		],
	}),
	scene({
		width: 2,
		height: 1.1,
		props: [
			["sunkMast", 0.7, 0.55, 0.35],
			["sunkBow", 1.05, -0.3, 0.1],
			["flotsam", 0.45, 0.5, 0],
		],
	}),
	scene({
		width: 2.2,
		height: 1.1,
		props: [
			["reef", 0.7, 0.05, 0.4],
			["hulk", 1, -0.6, 0.1],
			["sunkBow", 0.75, 0.65, 0.05],
		],
	}),
]
const ROUGH_STONES = [
	scene({
		width: 1.4,
		height: 0.8,
		props: [["ringStones", 1.45, 0, 0]],
	}),
	scene({
		width: 1.6,
		height: 0.8,
		props: [
			["dolmen", 0.95, 0, 0],
			["menhirs", 0.6, 0.75, 0.3],
		],
	}),
	scene({
		width: 1.5,
		height: 1,
		props: [
			["menhirs", 0.7, -0.5, 0.3],
			["menhirs", 0.95, 0.32, 0],
		],
	}),
	scene({
		width: 1.6,
		height: 1,
		props: [
			["trilithon", 0.8, -0.35, 0.3],
			["trilithon", 0.95, 0.3, 0],
		],
	}),
	scene({
		width: 1.6,
		height: 0.8,
		props: [["alignment", 1.5, 0, 0]],
	}),
	scene({
		width: 1.3,
		height: 1,
		props: [
			["monolith", 1, -0.1, 0.05],
			["fallen", 0.55, 0.5, 0],
		],
	}),
	scene({
		width: 1.5,
		height: 0.9,
		props: [
			["fallen", 0.8, -0.35, 0],
			["menhirs", 0.75, 0.4, 0.2],
		],
	}),
]
const pair = (kind: HouseKind): Scene =>
	scene({
		width: 1.3,
		height: 0.9,
		props: [
			[kind, 0.65, -0.4, 0.2],
			[kind, 0.9, 0.25, 0],
		],
	})
const single = (kind: HouseKind): Scene =>
	scene({ width: 1.3, height: 1, props: [[kind, 1.05, 0, 0]] })
const STELAE = [pair("stela"), single("stela")]
/** Stones that a people carved instead of leaving them rough. */
const CARVED: Partial<Record<SettlementStyle, readonly Scene[]>> = {
	norse: [
		pair("runestone"),
		single("runestone"),
		scene({
			width: 1.7,
			height: 0.8,
			props: [["shipStones", 1.6, 0, 0]],
		}),
	],
	polynesian: [
		scene({ width: 1.2, height: 0.8, props: [["statues", 1.15, 0, 0]] }),
		single("greatStatue"),
		pair("greatStatue"),
	],
	pyramid: STELAE,
	mudbrick: STELAE,
	yurt: [pair("deerStone"), single("deerStone"), ROUGH_STONES[2]],
	tibetan: [pair("chorten"), single("chorten")],
}
/** Styles whose travellers put up in a walled court. */
const COURTED: ReadonlySet<SettlementStyle> = new Set([
	"domed",
	"mudbrick",
	"towerhouse",
	"indic",
	"yurt",
])

function layoutsOf({
	theme,
	style,
	land,
	way,
}: ChoiceParams): readonly Scene[] {
	switch (theme) {
		case "monastery":
			return MONASTERIES
		case "mine":
			return MINES
		case "castle":
			return CASTLES
		case "quarry":
			return QUARRIES
		case "watchtower":
			return WATCHTOWERS
		case "inn":
			return COURTED.has(style) ? CARAVANSERAIS : ROADHOUSES
		case "mounds":
			return MOUNDS
		case "fishery":
			return FISHERIES
		case "loggers":
			return LOGGERS
		case "village":
			if (land !== "highland") return VILLAGES
			return way === "farm" ? TERRACED_VILLAGES : HILL_VILLAGES
		case "ruins":
			return RUINS
		case "deserted":
			return DESERTED
		case "shipwreck":
			return SHIPWRECKS
		case "stones":
			return CARVED[style] ?? ROUGH_STONES
		case "camp":
			return CAMP_SCENES.of({
				land: land ?? "steppe",
				style,
				way: way ?? "forage",
			})
	}
}

const GROWN: ReadonlySet<HouseKind> = new Set([
	"tree",
	"garden",
	"field",
	"fallow",
	"orchard",
])

/** All the ways in which a style may lay out a waymark. Nothing grows around arctic ones. */
function choices(params: ChoiceParams): readonly Scene[] {
	const layouts = layoutsOf(params)
	return params.style === "arctic" && params.theme !== "camp"
		? layouts.filter(({ props }) => !props.some(({ kind }) => GROWN.has(kind)))
		: layouts
}

const mirrored = ([x, y]: TownPoint): TownPoint => [-x, y]

/** What stands at a waymark; half of them are laid out the other way round. */
function of(params: SceneParams): Scene {
	const scenes = choices(params)
	const scene = scenes[Math.floor(params.roll() * scenes.length)]
	if (params.roll() < 0.5) return scene
	return {
		...scene,
		props: scene.props.map((prop) => ({ ...prop, foot: mirrored(prop.foot) })),
		walls: scene.walls.map((path) => path.map(mirrored).reverse()),
	}
}

export const WAYMARK_SCENES = { choices, of }
