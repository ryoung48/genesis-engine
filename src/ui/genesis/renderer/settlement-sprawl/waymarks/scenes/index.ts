import type { TownPoint } from "@/ui/genesis/renderer/settlement-sprawl/layout/plane/types"
import type {
	Scene,
	SceneParams,
} from "@/ui/genesis/renderer/settlement-sprawl/waymarks/scenes/types"
import type { SettlementStyle } from "@/ui/genesis/shared/settlement-styles/types"

const COURT = { width: 2.7, height: 1.5 }
/** Half the opening in the near wall of a monastery. */
const DOORWAY = 0.25
const SIDE = COURT.width / 2

/** Walls around a church or temple and the homes of its monks. */
const MONASTERY: Scene = {
	props: [
		{ foot: [-0.1, 0.48], kind: "abbey", size: 1.3 },
		{ foot: [0.8, 0.74], kind: "long", size: 0.72 },
		{ foot: [0.78, 0.24], kind: "gable", size: 0.7 },
		{ foot: [-0.87, 0.32], kind: "gableLeft", size: 0.7 },
	],
	walls: [
		[
			[DOORWAY, 0],
			[SIDE - 0.25, 0.06],
			[SIDE, 0.5],
			[SIDE - 0.12, COURT.height - 0.2],
			[0.2, COURT.height],
			[0.1 - SIDE, COURT.height - 0.12],
			[-SIDE, 0.35],
			[0.3 - SIDE, 0.04],
			[-DOORWAY, 0],
		],
	],
	...COURT,
}
const MINE: Scene = {
	props: [
		{ foot: [0, 0.3], kind: "mine", size: 1.6 },
		{ foot: [1.05, 0.05], kind: "winch", size: 0.95 },
		{ foot: [-1, 0], kind: "gable", size: 0.72 },
	],
	walls: [],
	width: 2.8,
	height: 1.5,
}
const QUARRY: Scene = {
	props: [
		{ foot: [0, 0.3], kind: "quarry", size: 1.65 },
		{ foot: [1.05, 0.1], kind: "crane", size: 0.95 },
		{ foot: [-0.75, 0], kind: "blocks", size: 0.62 },
	],
	walls: [],
	width: 2.8,
	height: 1.4,
}
const WATCHTOWER: Scene = {
	props: [
		{ foot: [0, 0.26], kind: "watchtower", size: 1.1 },
		{ foot: [0, 0], kind: "knoll", size: 1.3 },
	],
	walls: [],
	width: 1.3,
	height: 1.2,
}
const ROADHOUSE: Scene = {
	props: [
		{ foot: [-0.55, 0.42], kind: "tall", size: 0.85 },
		{ foot: [0.05, 0.25], kind: "long", size: 1 },
		{ foot: [0.78, 0.25], kind: "signpost", size: 0.72 },
		{ foot: [-0.3, 0], kind: "wagon", size: 0.55 },
	],
	walls: [],
	width: 1.9,
	height: 1.1,
}
const CARAVANSERAI: Scene = {
	props: [
		{ foot: [0, 0.25], kind: "caravanserai", size: 1.4 },
		{ foot: [0.55, 0], kind: "wagon", size: 0.55 },
	],
	walls: [],
	width: 1.5,
	height: 0.9,
}
const MOUNDS: Scene = {
	props: [
		{ foot: [-0.85, 0.45], kind: "mound", size: 0.9 },
		{ foot: [0.8, 0.5], kind: "mound", size: 0.75 },
		{ foot: [0, 0], kind: "barrow", size: 1.15 },
	],
	walls: [],
	width: 2.4,
	height: 1,
}
const RING: Scene = {
	props: [{ foot: [0, 0], kind: "ringStones", size: 1.45 }],
	walls: [],
	width: 1.4,
	height: 0.8,
}
const DOLMEN: Scene = {
	props: [
		{ foot: [0, 0], kind: "dolmen", size: 0.95 },
		{ foot: [0.75, 0.3], kind: "menhirs", size: 0.6 },
	],
	walls: [],
	width: 1.6,
	height: 0.8,
}
const MENHIRS: Scene = {
	props: [
		{ foot: [-0.5, 0.3], kind: "menhirs", size: 0.7 },
		{ foot: [0.32, 0], kind: "menhirs", size: 0.95 },
	],
	walls: [],
	width: 1.5,
	height: 1,
}
const STATUES: Scene = {
	props: [{ foot: [0, 0], kind: "statues", size: 1.15 }],
	walls: [],
	width: 1.2,
	height: 0.8,
}
const RUNESTONES: Scene = {
	props: [
		{ foot: [-0.4, 0.2], kind: "runestone", size: 0.65 },
		{ foot: [0.25, 0], kind: "runestone", size: 0.9 },
	],
	walls: [],
	width: 1.3,
	height: 0.9,
}
const STONES = [RING, DOLMEN, MENHIRS]
/** Stones that a people carved instead of leaving them rough. */
const CARVED: Partial<Record<SettlementStyle, Scene>> = {
	norse: RUNESTONES,
	polynesian: STATUES,
}
/** Styles whose travellers put up in a walled court. */
const COURTED: ReadonlySet<SettlementStyle> = new Set([
	"domed",
	"mudbrick",
	"indic",
	"yurt",
])

function planOf({ theme, style, roll }: SceneParams): Scene {
	switch (theme) {
		case "monastery":
			return MONASTERY
		case "mine":
			return MINE
		case "quarry":
			return QUARRY
		case "watchtower":
			return WATCHTOWER
		case "inn":
			return COURTED.has(style) ? CARAVANSERAI : ROADHOUSE
		case "mounds":
			return MOUNDS
		case "stones":
			return CARVED[style] ?? STONES[Math.floor(roll() * STONES.length)]
	}
}

const mirrored = ([x, y]: TownPoint): TownPoint => [-x, y]

/** What stands at a waymark; half of them are laid out the other way round. */
function of(params: SceneParams): Scene {
	const scene = planOf(params)
	if (params.roll() < 0.5) return scene
	return {
		...scene,
		props: scene.props.map((prop) => ({ ...prop, foot: mirrored(prop.foot) })),
		walls: scene.walls.map((path) => path.map(mirrored)),
	}
}

export const WAYMARK_SCENES = { of }
