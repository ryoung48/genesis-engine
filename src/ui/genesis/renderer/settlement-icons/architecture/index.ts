import type {
	Architecture,
	Parts,
} from "@/ui/genesis/renderer/settlement-icons/architecture/types"
import { SHAPES } from "@/ui/genesis/renderer/settlement-icons/shapes"
import type {
	SettlementIconKey,
	SettlementIconLayer,
	SettlementIconPart,
} from "@/ui/genesis/renderer/settlement-icons/types"
import type { Shading } from "@/ui/genesis/renderer/terrain-icon-overlay/pen/types"
import type { SettlementStyle } from "@/ui/genesis/shared/settlement-styles/types"

const {
	arch,
	battlement,
	box,
	cone,
	dome,
	eaves,
	hip,
	hogback,
	onion,
	palisade,
	peak,
	saddle,
	spire,
	taper,
	uprights,
} = SHAPES

/** Light comes from the left, as on the terrain icons. */
const SIDE: Shading = {
	tone: 0.55,
	from: [1, 0.5],
	to: [0.2, 0.5],
	lines: null,
}

const body = (path: string): SettlementIconPart => ({
	path,
	fill: "paper",
	shading: SIDE,
})
const roof = (path: string): SettlementIconPart => ({
	path,
	fill: "roof",
	shading: null,
})
const door = (path: string): SettlementIconPart => ({
	path,
	fill: "door",
	shading: null,
})
const line = (path: string): SettlementIconPart => ({
	path,
	fill: "none",
	shading: null,
})

const GATE = door(arch({ cx: 50, base: 84, r: 7, h: 14 }))

const STONE_WALL: Parts = [
	body(battlement({ x: 20, top: 62, w: 60, base: 84, teeth: 6, tooth: 5 })),
	GATE,
	body(battlement({ x: 10, top: 52, w: 16, base: 84, teeth: 3, tooth: 5 })),
	body(battlement({ x: 74, top: 52, w: 16, base: 84, teeth: 3, tooth: 5 })),
]

const GATEHOUSE_WALL: Parts = [
	body(battlement({ x: 10, top: 66, w: 80, base: 84, teeth: 9, tooth: 4 })),
	body(box({ x: 35, top: 60, w: 30, base: 84 })),
	GATE,
	roof(eaves({ cx: 50, base: 62, r: 24, h: 13, ridge: 11 })),
]

const CASTLE: Parts = [
	body(box({ x: 38, top: 30, w: 24, base: 62 })),
	roof(cone({ cx: 50, base: 31, r: 16, h: 26 })),
	body(battlement({ x: 24, top: 56, w: 52, base: 82, teeth: 4, tooth: 5 })),
	door(arch({ cx: 50, base: 82, r: 7, h: 14 })),
	body(box({ x: 10, top: 46, w: 18, base: 82 })),
	roof(cone({ cx: 19, base: 47, r: 12, h: 22 })),
	body(box({ x: 72, top: 46, w: 18, base: 82 })),
	roof(cone({ cx: 81, base: 47, r: 12, h: 22 })),
]

const KREMLIN_WALL: Parts = [
	body(battlement({ x: 20, top: 63, w: 60, base: 84, teeth: 7, tooth: 5 })),
	GATE,
	body(box({ x: 11, top: 57, w: 15, base: 84 })),
	roof(cone({ cx: 18.5, base: 58, r: 10, h: 22 })),
	body(box({ x: 74, top: 57, w: 15, base: 84 })),
	roof(cone({ cx: 81.5, base: 58, r: 10, h: 22 })),
]

const MUD_WALL: Parts = [
	body(box({ x: 18, top: 66, w: 64, base: 84 })),
	GATE,
	body(taper({ x: 9, top: 54, w: 19, base: 84, inset: 4 })),
	body(taper({ x: 72, top: 54, w: 19, base: 84, inset: 4 })),
]

const BASTION_WALL: Parts = [
	body(box({ x: 20, top: 65, w: 60, base: 84 })),
	GATE,
	body(box({ x: 11, top: 58, w: 16, base: 84 })),
	roof(dome({ cx: 19, base: 58, r: 9, h: 10 })),
	body(box({ x: 73, top: 58, w: 16, base: 84 })),
	roof(dome({ cx: 81, base: 58, r: 9, h: 10 })),
]

const STAKES = { x: 12, top: 62, w: 76, base: 84, teeth: 10, tooth: 6 }
const PALISADE: Parts = [
	body(palisade(STAKES)),
	line(uprights({ ...STAKES, top: 69 })),
	door(box({ x: 42.4, top: 68, w: 15.2, base: 84 })),
]

const BLOCK_WALL: Parts = [
	body(taper({ x: 10, top: 68, w: 80, base: 84, inset: 4 })),
	line("M13 76 L87 76"),
	body(taper({ x: 36, top: 60, w: 28, base: 84, inset: 3 })),
	door(taper({ x: 43, top: 68, w: 14, base: 84, inset: 2 })),
]

const BANDED_WALL: Parts = [
	body(taper({ x: 16, top: 66, w: 68, base: 84, inset: 2 })),
	roof(box({ x: 17, top: 64, w: 66, base: 69 })),
	body(taper({ x: 9, top: 56, w: 18, base: 84, inset: 3 })),
	roof(box({ x: 10, top: 54, w: 16, base: 60 })),
	body(taper({ x: 73, top: 56, w: 18, base: 84, inset: 3 })),
	roof(box({ x: 74, top: 54, w: 16, base: 60 })),
	door(taper({ x: 43, top: 71, w: 14, base: 84, inset: 2 })),
]

const RAMPART_WALL: Parts = [
	body(box({ x: 14, top: 64, w: 72, base: 74 })),
	roof(hip({ cx: 50, base: 65, r: 40, h: 5, ridge: 37 })),
	body(taper({ x: 8, top: 73, w: 84, base: 85, inset: 5 })),
	body(box({ x: 42, top: 66, w: 16, base: 85 })),
	roof(eaves({ cx: 50, base: 68, r: 14, h: 8, ridge: 8 })),
	door(box({ x: 45.5, top: 72, w: 9, base: 85 })),
]

const POST_FENCE: Parts = [
	...PALISADE,
	body(palisade({ x: 9, top: 50, w: 7, base: 85, teeth: 1, tooth: 6 })),
	body(palisade({ x: 84, top: 50, w: 7, base: 85, teeth: 1, tooth: 6 })),
]

const ARCHITECTURE: Record<SettlementStyle, Architecture> = {
	gabled: {
		town: [
			body(box({ x: 42, top: 40, w: 18, base: 78 })),
			roof(cone({ cx: 51, base: 41, r: 12, h: 32 })),
			body(box({ x: 14, top: 60, w: 28, base: 78 })),
			roof(hip({ cx: 28, base: 61, r: 19, h: 16, ridge: 10 })),
			body(box({ x: 56, top: 63, w: 30, base: 80 })),
			roof(hip({ cx: 71, base: 64, r: 20, h: 15, ridge: 10 })),
		],
		capital: [
			body(box({ x: 40, top: 50, w: 46, base: 80 })),
			roof(hip({ cx: 63, base: 51, r: 27, h: 20, ridge: 21 })),
			body(box({ x: 16, top: 38, w: 14, base: 80 })),
			roof(cone({ cx: 23, base: 39, r: 10, h: 30 })),
			body(box({ x: 38, top: 38, w: 14, base: 80 })),
			roof(cone({ cx: 45, base: 39, r: 10, h: 30 })),
			body("M28 80 L28 54 L34 44 L40 54 L40 80 Z"),
			door(arch({ cx: 34, base: 80, r: 4, h: 13 })),
			door(arch({ cx: 63, base: 72, r: 3, h: 12 })),
			door(arch({ cx: 75, base: 72, r: 3, h: 12 })),
		],
		wall: STONE_WALL,
	},
	mediterranean: {
		town: [
			body(box({ x: 58, top: 26, w: 15, base: 78 })),
			roof(cone({ cx: 65.5, base: 27, r: 11, h: 11 })),
			door(arch({ cx: 65.5, base: 43, r: 3, h: 9 })),
			body(box({ x: 14, top: 54, w: 34, base: 78 })),
			roof(hip({ cx: 31, base: 55, r: 21, h: 9, ridge: 13 })),
			body(box({ x: 42, top: 64, w: 42, base: 80 })),
			roof(hip({ cx: 63, base: 65, r: 25, h: 9, ridge: 16 })),
		],
		capital: [
			body(box({ x: 74, top: 28, w: 12, base: 80 })),
			roof(cone({ cx: 80, base: 29, r: 9, h: 11 })),
			body(box({ x: 30, top: 38, w: 30, base: 60 })),
			roof(dome({ cx: 45, base: 39, r: 18, h: 23 })),
			body(box({ x: 42, top: 9, w: 6, base: 17 })),
			body(box({ x: 14, top: 58, w: 62, base: 80 })),
			roof(hip({ cx: 45, base: 59, r: 35, h: 8, ridge: 28 })),
			door(arch({ cx: 26, base: 80, r: 4.5, h: 13 })),
			door(arch({ cx: 45, base: 80, r: 4.5, h: 13 })),
			door(arch({ cx: 64, base: 80, r: 4.5, h: 13 })),
		],
		wall: STONE_WALL,
	},
	domed: {
		town: [
			body(box({ x: 71, top: 24, w: 9, base: 78 })),
			roof(onion({ cx: 75.5, base: 25, r: 7, h: 14 })),
			body(box({ x: 32, top: 50, w: 32, base: 78 })),
			roof(dome({ cx: 48, base: 51, r: 15, h: 18 })),
			body(box({ x: 12, top: 60, w: 28, base: 80 })),
			body(box({ x: 54, top: 64, w: 32, base: 80 })),
			door(arch({ cx: 26, base: 80, r: 4, h: 12 })),
			door(arch({ cx: 70, base: 80, r: 4, h: 11 })),
		],
		capital: [
			body(box({ x: 18, top: 30, w: 9, base: 80 })),
			roof(onion({ cx: 22.5, base: 31, r: 7, h: 15 })),
			body(box({ x: 73, top: 30, w: 9, base: 80 })),
			roof(onion({ cx: 77.5, base: 31, r: 7, h: 15 })),
			body(box({ x: 34, top: 40, w: 32, base: 56 })),
			roof(onion({ cx: 50, base: 42, r: 24, h: 35 })),
			body(box({ x: 23, top: 56, w: 54, base: 80 })),
			body(box({ x: 39, top: 49, w: 22, base: 80 })),
			door(arch({ cx: 50, base: 80, r: 7, h: 22 })),
			door(arch({ cx: 31, base: 80, r: 3.5, h: 13 })),
			door(arch({ cx: 69, base: 80, r: 3.5, h: 13 })),
		],
		wall: STONE_WALL,
	},
	pagoda: {
		town: [
			body(box({ x: 40, top: 36, w: 20, base: 76 })),
			roof(eaves({ cx: 50, base: 54, r: 21, h: 13, ridge: 9 })),
			roof(eaves({ cx: 50, base: 36, r: 18, h: 20, ridge: 5 })),
			body(box({ x: 15, top: 64, w: 26, base: 80 })),
			roof(eaves({ cx: 28, base: 66, r: 20, h: 15, ridge: 9 })),
			body(box({ x: 59, top: 64, w: 26, base: 80 })),
			roof(eaves({ cx: 72, base: 66, r: 20, h: 15, ridge: 9 })),
		],
		capital: [
			line("M50 4 L50 14"),
			body(box({ x: 40, top: 20, w: 20, base: 34 })),
			roof(eaves({ cx: 50, base: 23, r: 19, h: 13, ridge: 3 })),
			body(box({ x: 35, top: 36, w: 30, base: 52 })),
			roof(eaves({ cx: 50, base: 39, r: 26, h: 12, ridge: 11 })),
			body(box({ x: 28, top: 54, w: 44, base: 78 })),
			roof(eaves({ cx: 50, base: 57, r: 34, h: 13, ridge: 17 })),
			body(box({ x: 16, top: 76, w: 68, base: 83 })),
			door(box({ x: 44, top: 64, w: 12, base: 77 })),
			line("M36 60 L36 76 M64 60 L64 76"),
		],
		wall: GATEHOUSE_WALL,
	},
	onion: {
		town: [
			body(box({ x: 43, top: 38, w: 14, base: 78 })),
			roof(onion({ cx: 50, base: 39, r: 13, h: 31 })),
			body(box({ x: 14, top: 62, w: 24, base: 80 })),
			roof(cone({ cx: 26, base: 63, r: 17, h: 22 })),
			body(box({ x: 60, top: 62, w: 24, base: 80 })),
			roof(cone({ cx: 72, base: 63, r: 17, h: 22 })),
		],
		capital: [
			body(box({ x: 43, top: 33, w: 14, base: 60 })),
			roof(onion({ cx: 50, base: 34, r: 14, h: 30 })),
			body(box({ x: 20, top: 46, w: 12, base: 62 })),
			roof(onion({ cx: 26, base: 47, r: 11, h: 25 })),
			body(box({ x: 68, top: 46, w: 12, base: 62 })),
			roof(onion({ cx: 74, base: 47, r: 11, h: 25 })),
			body(box({ x: 14, top: 58, w: 72, base: 80 })),
			door(arch({ cx: 50, base: 80, r: 6, h: 15 })),
			door(arch({ cx: 28, base: 74, r: 3, h: 9 })),
			door(arch({ cx: 72, base: 74, r: 3, h: 9 })),
		],
		wall: KREMLIN_WALL,
	},
	mudbrick: {
		town: [
			body(taper({ x: 38, top: 30, w: 22, base: 78, inset: 5 })),
			line("M36 42 L62 42 M36 54 L62 54"),
			body(taper({ x: 12, top: 56, w: 30, base: 80, inset: 3 })),
			line("M10 63 L18 63 M36 63 L44 63"),
			body(box({ x: 62, top: 60, w: 20, base: 80 })),
			roof(cone({ cx: 72, base: 61, r: 15, h: 19 })),
			door(arch({ cx: 27, base: 80, r: 4, h: 12 })),
		],
		capital: [
			body(taper({ x: 14, top: 44, w: 72, base: 80, inset: 2 })),
			body("M16 80 L20 30 L25 20 L30 30 L34 80 Z"),
			body("M40 80 L44 18 L50 7 L56 18 L60 80 Z"),
			body("M66 80 L70 30 L75 20 L80 30 L84 80 Z"),
			line("M15 38 L35 38 M14 50 L36 50 M38 30 L62 30 M38 44 L62 44"),
			line("M65 38 L85 38 M64 50 L86 50"),
			door(arch({ cx: 50, base: 80, r: 5, h: 16 })),
		],
		wall: MUD_WALL,
	},
	thatched: {
		town: [
			body(box({ x: 38, top: 50, w: 24, base: 70 })),
			roof(cone({ cx: 50, base: 52, r: 20, h: 32 })),
			body(box({ x: 16, top: 64, w: 22, base: 80 })),
			roof(cone({ cx: 27, base: 66, r: 18, h: 26 })),
			body(box({ x: 60, top: 64, w: 24, base: 81 })),
			roof(cone({ cx: 72, base: 66, r: 19, h: 26 })),
			door(arch({ cx: 27, base: 80, r: 3.5, h: 10 })),
			door(arch({ cx: 72, base: 81, r: 3.5, h: 10 })),
		],
		capital: [
			body(box({ x: 14, top: 58, w: 18, base: 74 })),
			roof(cone({ cx: 23, base: 60, r: 15, h: 23 })),
			body(box({ x: 68, top: 58, w: 18, base: 74 })),
			roof(cone({ cx: 77, base: 60, r: 15, h: 23 })),
			body(box({ x: 28, top: 54, w: 44, base: 80 })),
			roof(dome({ cx: 50, base: 57, r: 31, h: 32 })),
			roof(cone({ cx: 50, base: 30, r: 13, h: 20 })),
			door(arch({ cx: 50, base: 80, r: 6, h: 17 })),
		],
		wall: PALISADE,
	},
	indic: {
		town: [
			body(spire({ cx: 50, base: 78, r: 14, h: 64 })),
			line("M38 60 L62 60 M39 48 L61 48 M42 36 L58 36"),
			line("M50 14 L50 7"),
			body(box({ x: 12, top: 60, w: 26, base: 80 })),
			roof(hip({ cx: 25, base: 61, r: 16, h: 7, ridge: 11 })),
			body(box({ x: 62, top: 60, w: 26, base: 80 })),
			roof(hip({ cx: 75, base: 61, r: 16, h: 7, ridge: 11 })),
			door(arch({ cx: 50, base: 78, r: 4.5, h: 12 })),
		],
		capital: [
			body(spire({ cx: 27, base: 62, r: 11, h: 38 })),
			body(spire({ cx: 73, base: 62, r: 11, h: 38 })),
			body(spire({ cx: 50, base: 64, r: 16, h: 58 })),
			line("M36 48 L64 48 M37 37 L63 37 M41 26 L59 26"),
			line("M18 50 L36 50 M64 50 L82 50"),
			body(box({ x: 14, top: 62, w: 72, base: 80 })),
			roof(box({ x: 11, top: 58, w: 78, base: 64 })),
			door(arch({ cx: 50, base: 80, r: 5, h: 13 })),
			line("M26 66 L26 80 M36 66 L36 80 M64 66 L64 80 M74 66 L74 80"),
		],
		wall: BASTION_WALL,
	},
	stilted: {
		town: [
			line("M38 52 L38 66 M62 52 L62 66"),
			body(box({ x: 36, top: 42, w: 28, base: 56 })),
			roof(saddle({ cx: 50, base: 44, r: 17, h: 28, ridge: 25 })),
			line("M18 72 L18 82 M38 72 L38 82"),
			body(box({ x: 16, top: 62, w: 24, base: 75 })),
			roof(saddle({ cx: 28, base: 64, r: 14, h: 22, ridge: 19 })),
			line("M62 72 L62 82 M82 72 L82 82"),
			body(box({ x: 60, top: 62, w: 24, base: 75 })),
			roof(saddle({ cx: 72, base: 64, r: 14, h: 22, ridge: 19 })),
		],
		capital: [
			line("M50 12 L50 3"),
			body(spire({ cx: 50, base: 62, r: 15, h: 52 })),
			body(dome({ cx: 50, base: 62, r: 21, h: 24 })),
			body(box({ x: 25, top: 60, w: 50, base: 71 })),
			body(box({ x: 15, top: 70, w: 70, base: 82 })),
			body(spire({ cx: 21, base: 71, r: 7, h: 29 })),
			body(spire({ cx: 79, base: 71, r: 7, h: 29 })),
			door(arch({ cx: 50, base: 82, r: 5, h: 13 })),
		],
		wall: PALISADE,
	},
	yurt: {
		town: [
			body(box({ x: 33, top: 46, w: 34, base: 62 })),
			roof(dome({ cx: 50, base: 47, r: 20, h: 16 })),
			body(box({ x: 13, top: 64, w: 32, base: 80 })),
			roof(dome({ cx: 29, base: 65, r: 19, h: 15 })),
			body(box({ x: 55, top: 64, w: 32, base: 80 })),
			roof(dome({ cx: 71, base: 65, r: 19, h: 15 })),
			door(box({ x: 25, top: 69, w: 8, base: 80 })),
			door(box({ x: 67, top: 69, w: 8, base: 80 })),
		],
		capital: [
			line("M26 60 L26 14 M72 60 L72 14"),
			roof("M26 15 L41 20 L26 27 Z"),
			roof("M72 15 L86 20 L72 27 Z"),
			body(box({ x: 21, top: 58, w: 58, base: 80 })),
			roof(dome({ cx: 50, base: 60, r: 34, h: 32 })),
			roof(dome({ cx: 50, base: 30, r: 8, h: 8 })),
			door(box({ x: 43, top: 63, w: 14, base: 80 })),
		],
		wall: MUD_WALL,
	},
	pyramid: {
		town: [
			body(taper({ x: 30, top: 56, w: 44, base: 78, inset: 4 })),
			body(taper({ x: 37, top: 40, w: 30, base: 57, inset: 3 })),
			body(box({ x: 44, top: 28, w: 16, base: 41 })),
			roof(box({ x: 41, top: 21, w: 22, base: 29 })),
			line("M48 41 L46 78 M56 41 L58 78"),
			body(box({ x: 12, top: 66, w: 22, base: 81 })),
			roof(hip({ cx: 23, base: 67, r: 15, h: 14, ridge: 7 })),
			body(box({ x: 68, top: 66, w: 20, base: 81 })),
			roof(hip({ cx: 78, base: 67, r: 13, h: 14, ridge: 6 })),
		],
		capital: [
			body(taper({ x: 9, top: 66, w: 82, base: 81, inset: 5 })),
			body(taper({ x: 18, top: 51, w: 64, base: 67, inset: 5 })),
			body(taper({ x: 27, top: 37, w: 46, base: 52, inset: 4 })),
			body(box({ x: 37, top: 23, w: 26, base: 38 })),
			roof(box({ x: 33, top: 13, w: 34, base: 24 })),
			door(box({ x: 45, top: 28, w: 10, base: 38 })),
			body("M43 38 L57 38 L61 81 L39 81 Z"),
			line("M43 46 L57 46 M42 54 L58 54 M42 62 L58 62 M41 70 L59 70"),
		],
		wall: BLOCK_WALL,
	},
	lodge: {
		town: [
			line("M46 14 L54 26 M54 14 L46 26"),
			body(cone({ cx: 50, base: 68, r: 19, h: 48 })),
			line("M22 32 L30 44 M30 32 L22 44"),
			body(cone({ cx: 26, base: 80, r: 16, h: 42 })),
			line("M70 32 L78 44 M78 32 L70 44"),
			body(cone({ cx: 74, base: 80, r: 16, h: 42 })),
			door(cone({ cx: 26, base: 80, r: 5, h: 16 })),
			door(cone({ cx: 74, base: 80, r: 5, h: 16 })),
		],
		capital: [
			line("M20 18 L28 30 M28 18 L20 30"),
			body(cone({ cx: 24, base: 66, r: 16, h: 42 })),
			line("M72 18 L80 30 M80 18 L72 30"),
			body(cone({ cx: 76, base: 66, r: 16, h: 42 })),
			roof("M14 81 L14 58 Q16 36 34 36 L66 36 Q84 36 86 58 L86 81 Z"),
			line("M32 37 L32 80 M68 37 L68 80 M15 58 L85 58"),
			body(arch({ cx: 50, base: 81, r: 13, h: 36 })),
			door(arch({ cx: 50, base: 81, r: 5, h: 19 })),
		],
		wall: PALISADE,
	},
	norse: {
		town: [
			line("M47 22 L55 35 M44 34 L53 23 M90 34 L81 23 M87 22 L79 35"),
			body(box({ x: 48, top: 48, w: 38, base: 62 })),
			roof(hogback({ cx: 67, base: 52, r: 23, h: 21, ridge: 15 })),
			line("M10 45 L18 58 M7 57 L16 46 M69 57 L60 46 M66 45 L58 58"),
			body(box({ x: 12, top: 71, w: 52, base: 82 })),
			roof(hogback({ cx: 38, base: 75, r: 31, h: 24, ridge: 23 })),
			door(box({ x: 33, top: 70, w: 10, base: 82 })),
			body(box({ x: 72, top: 73, w: 18, base: 82 })),
			roof(cone({ cx: 81, base: 74, r: 13, h: 15 })),
		],
		capital: [
			line("M50 4 L50 14"),
			roof(cone({ cx: 50, base: 30, r: 9, h: 20 })),
			body(box({ x: 42, top: 29, w: 16, base: 38 })),
			line("M34 34 L30 27 M66 34 L70 27"),
			roof(hip({ cx: 50, base: 49, r: 23, h: 15, ridge: 12 })),
			body(box({ x: 33, top: 48, w: 34, base: 57 })),
			line("M24 54 L19 46 M76 54 L81 46"),
			roof(hip({ cx: 50, base: 70, r: 35, h: 16, ridge: 23 })),
			body(box({ x: 21, top: 69, w: 58, base: 82 })),
			line("M30 70 L30 82 M70 70 L70 82"),
			roof(cone({ cx: 50, base: 69, r: 15, h: 23 })),
			body(box({ x: 41, top: 68, w: 18, base: 82 })),
			door(arch({ cx: 50, base: 82, r: 5, h: 12 })),
		],
		wall: PALISADE,
	},
	japanese: {
		town: [
			body(box({ x: 40, top: 48, w: 40, base: 64 })),
			roof(eaves({ cx: 60, base: 50, r: 31, h: 12, ridge: 18 })),
			roof(cone({ cx: 60, base: 41, r: 17, h: 17 })),
			body(box({ x: 50, top: 66, w: 36, base: 81 })),
			roof(eaves({ cx: 68, base: 68, r: 27, h: 14, ridge: 15 })),
			door(box({ x: 63, top: 71, w: 10, base: 81 })),
			body(box({ x: 14, top: 50, w: 5, base: 82 })),
			body(box({ x: 34, top: 50, w: 5, base: 82 })),
			body(box({ x: 11, top: 58, w: 31, base: 62 })),
			roof("M5 43 Q26.5 50 48 43 L46 51 Q26.5 55 7 51 Z"),
		],
		capital: [
			body(box({ x: 39, top: 20, w: 22, base: 32 })),
			roof(eaves({ cx: 50, base: 22, r: 20, h: 9, ridge: 12 })),
			roof(cone({ cx: 50, base: 15, r: 11, h: 12 })),
			body(box({ x: 33, top: 36, w: 34, base: 48 })),
			roof(eaves({ cx: 50, base: 37, r: 27, h: 9, ridge: 16 })),
			body(box({ x: 26, top: 52, w: 48, base: 66 })),
			roof(eaves({ cx: 50, base: 54, r: 35, h: 11, ridge: 22 })),
			roof(cone({ cx: 50, base: 53, r: 12, h: 13 })),
			door(box({ x: 34, top: 57, w: 5, base: 62 })),
			door(box({ x: 47.5, top: 57, w: 5, base: 62 })),
			door(box({ x: 61, top: 57, w: 5, base: 62 })),
			body("M10 84 Q19 78 22 65 L78 65 Q81 78 90 84 Z"),
			line(
				"M19 74 L81 74 M36 66 L36 74 M58 66 L58 74 M46 74 L46 84 M69 74 L69 84",
			),
		],
		wall: RAMPART_WALL,
	},
	tibetan: {
		town: [
			line("M52 26 L52 12 L62 16 L52 20"),
			body(taper({ x: 34, top: 28, w: 36, base: 62, inset: 4 })),
			roof(box({ x: 36, top: 25, w: 32, base: 32 })),
			door(box({ x: 43, top: 38, w: 5, base: 45 })),
			door(box({ x: 56, top: 38, w: 5, base: 45 })),
			body(taper({ x: 10, top: 48, w: 42, base: 82, inset: 4 })),
			roof(box({ x: 12, top: 45, w: 38, base: 52 })),
			door(box({ x: 19, top: 58, w: 5, base: 65 })),
			door(box({ x: 38, top: 58, w: 5, base: 65 })),
			door(box({ x: 27, top: 70, w: 8, base: 82 })),
			body(taper({ x: 56, top: 59, w: 34, base: 82, inset: 3 })),
			roof(box({ x: 58, top: 56, w: 30, base: 62 })),
			door(box({ x: 69, top: 69, w: 8, base: 82 })),
		],
		capital: [
			body(taper({ x: 30, top: 20, w: 40, base: 62, inset: 4 })),
			roof(box({ x: 32, top: 17, w: 36, base: 25 })),
			roof(eaves({ cx: 50, base: 17, r: 16, h: 9, ridge: 7 })),
			door(box({ x: 39, top: 31, w: 5, base: 38 })),
			door(box({ x: 47.5, top: 31, w: 5, base: 38 })),
			door(box({ x: 56, top: 31, w: 5, base: 38 })),
			body(taper({ x: 7, top: 42, w: 32, base: 82, inset: 4 })),
			roof(box({ x: 9, top: 39, w: 28, base: 46 })),
			door(box({ x: 17, top: 53, w: 4, base: 60 })),
			door(box({ x: 26, top: 53, w: 4, base: 60 })),
			body(taper({ x: 61, top: 42, w: 32, base: 82, inset: 4 })),
			roof(box({ x: 63, top: 39, w: 28, base: 46 })),
			door(box({ x: 71, top: 53, w: 4, base: 60 })),
			door(box({ x: 80, top: 53, w: 4, base: 60 })),
			body(taper({ x: 26, top: 58, w: 48, base: 84, inset: 3 })),
			line("M28 84 L50 70 L72 84"),
			door(box({ x: 46, top: 60, w: 8, base: 70 })),
		],
		wall: BANDED_WALL,
	},
	polynesian: {
		town: [
			body(box({ x: 35, top: 56, w: 30, base: 70 })),
			roof(peak({ cx: 50, base: 60, r: 25, h: 48 })),
			line("M44 44 L56 44"),
			body(box({ x: 14, top: 68, w: 22, base: 80 })),
			roof(peak({ cx: 25, base: 71, r: 19, h: 34 })),
			body(box({ x: 64, top: 68, w: 22, base: 80 })),
			roof(peak({ cx: 75, base: 71, r: 19, h: 34 })),
			door(box({ x: 21.5, top: 72, w: 7, base: 80 })),
			door(box({ x: 71.5, top: 72, w: 7, base: 80 })),
			body(box({ x: 9, top: 79, w: 82, base: 84 })),
		],
		capital: [
			line("M44 4 L50 14 L56 4"),
			body(box({ x: 28, top: 58, w: 44, base: 72 })),
			roof(peak({ cx: 50, base: 62, r: 38, h: 52 })),
			body(peak({ cx: 50, base: 62, r: 24, h: 35 })),
			line("M50 28 L50 50 M41 50 L59 50"),
			door(box({ x: 45, top: 56, w: 10, base: 72 })),
			body(box({ x: 18, top: 71, w: 64, base: 77 })),
			body(box({ x: 9, top: 77, w: 82, base: 84 })),
			line("M13 77 L13 62 M87 77 L87 62"),
		],
		wall: POST_FENCE,
	},
}

function layers({
	style,
	kind,
	walled,
}: SettlementIconKey): SettlementIconLayer[] {
	const { [kind]: buildings, wall } = ARCHITECTURE[style]
	if (!walled) return [{ parts: buildings, scale: 1, lift: 0 }]
	if (style === "gabled" && kind === "capital")
		return [{ parts: CASTLE, scale: 1, lift: 0 }]
	return [
		{ parts: buildings, scale: 0.84, lift: 8 },
		{ parts: wall, scale: 0.95, lift: 2 },
	]
}

export const SETTLEMENT_ARCHITECTURE = { layers }
