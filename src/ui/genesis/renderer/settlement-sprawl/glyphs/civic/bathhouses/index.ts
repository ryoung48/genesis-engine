import { SHAPES } from "@/ui/genesis/renderer/settlement-icons/shapes"
import type { CivicDrawings } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/civic/types"
import { PARTS } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/parts"
import type { Glyph } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/types"

const { arch, box, cone, dome, eaves, hip, taper } = SHAPES
const { wall, roof, line, fine, oval, smoke } = PARTS

/** Vaulted halls with great half-round windows, and a domed hot room. */
const THERMAE: Glyph = [
	wall("M20 66L20 42Q29 28 38 42Q47 28 56 42Q65 28 74 42L74 66Z"),
	roof(dome({ cx: 79, base: 64, r: 17, h: 24 })),
	wall(box({ x: 6, top: 64, w: 90, base: 90 })),
	roof(box({ x: 3, top: 60, w: 96, base: 66 })),
	line(
		`${[29, 47, 65].map((cx) => `M${cx - 6} 52A6 7 0 0 1 ${cx + 6} 52Z`).join("")}${[18, 34, 50, 66, 82].map((cx) => arch({ cx, base: 90, r: 5, h: 16 })).join("")}`,
	),
	fine(`${smoke(32, 30)}${smoke(70, 37)}`),
]
/** Many small domes around a large one, pierced to let in the light. */
const HAMMAM: Glyph = [
	wall(box({ x: 84, top: 34, w: 8, base: 70 })),
	wall(box({ x: 34, top: 48, w: 32, base: 62 })),
	roof(dome({ cx: 50, base: 50, r: 21, h: 26 })),
	...[17, 82].map((cx) => roof(dome({ cx, base: 67, r: 13, h: 16 }))),
	wall(box({ x: 5, top: 65, w: 90, base: 90 })),
	...[33, 67].map((cx) => roof(dome({ cx, base: 70, r: 10, h: 13 }))),
	line(
		`${arch({ cx: 50, base: 90, r: 8, h: 19 })}M20 76L20 82M32 76L32 82M68 76L68 82M80 76L80 82M43 40L43 41M50 34L50 35M57 40L57 41`,
	),
	fine(smoke(85, 32)),
]
/** A hot spring among rocks, before its pavilion. */
const HOT_SPRING: Glyph = [
	wall(box({ x: 24, top: 46, w: 46, base: 66 })),
	roof(eaves({ cx: 47, base: 50, r: 38, h: 20, ridge: 20 })),
	line("M34 52L34 66M47 52L47 66M60 52L60 66"),
	wall(
		"M8 78Q4 68 16 66Q28 60 44 64Q62 58 76 65Q94 66 93 77Q94 88 76 89Q50 94 24 89Q8 88 8 78Z",
	),
	roof(oval(50, 77, 32, 8)),
	line("M17 70L22 74M80 70L77 74M34 90L36 85M66 90L64 85"),
	fine(`${smoke(38, 74)}${smoke(60, 78)}`),
]
/** A square pool with steps down to the water on every side. */
const STEPPED_TANK: Glyph = [
	wall(box({ x: 38, top: 32, w: 24, base: 50 })),
	roof(dome({ cx: 50, base: 33, r: 15, h: 15 })),
	line("M50 18L50 11M45 36L45 50M55 36L55 50"),
	...[14, 86].map((cx) => wall(box({ x: cx - 5, top: 40, w: 10, base: 52 }))),
	...[14, 86].map((cx) => roof(dome({ cx, base: 41, r: 8, h: 9 }))),
	wall("M3 90L15 49L85 49L97 90Z"),
	wall("M13 86L23 54L77 54L87 86Z"),
	roof("M29 79L34 63L66 63L71 79Z"),
	fine(
		"M18 84L27 57M82 84L73 57M21 82L79 82M28 58L72 58M36 54L36 63M64 54L64 63",
	),
]
/** A log bathhouse with its stove alight, and a tub at the door. */
const LOG_BATHHOUSE: Glyph = [
	wall(box({ x: 60, top: 26, w: 9, base: 50 })),
	wall(box({ x: 20, top: 60, w: 60, base: 90 })),
	roof(hip({ cx: 50, base: 62, r: 38, h: 22, ridge: 27 })),
	line(
		"M20 70L42 70M58 70L80 70M20 80L42 80M58 80L80 80M43 90L43 69L57 69L57 90",
	),
	wall("M4 78L6 90L18 90L20 78Z"),
	fine(smoke(64, 25)),
]
/** A low dome of stone or clay, heated from a fire at its side. */
const SWEAT_HOUSE: Glyph = [
	wall(taper({ x: 6, top: 80, w: 88, base: 90, inset: 5 })),
	wall(box({ x: 68, top: 58, w: 16, base: 81 })),
	wall(dome({ cx: 42, base: 81, r: 30, h: 36 })),
	line(
		`${arch({ cx: 42, base: 81, r: 6, h: 15 })}M18 64Q42 58 66 64M26 54Q42 49 58 54`,
	),
	fine(`${smoke(40, 44)}${smoke(74, 57)}`),
]
/** A stone bath hall that steams through the louvre on its roof. */
const STEWS: Glyph = [
	wall(box({ x: 26, top: 56, w: 62, base: 90 })),
	roof(hip({ cx: 57, base: 58, r: 37, h: 26, ridge: 25 })),
	wall(box({ x: 50, top: 24, w: 14, base: 35 })),
	roof(cone({ cx: 57, base: 25, r: 11, h: 11 })),
	wall(box({ x: 10, top: 62, w: 24, base: 90 })),
	roof(cone({ cx: 22, base: 64, r: 17, h: 24 })),
	line(
		`${[46, 62, 78].map((cx) => arch({ cx, base: 84, r: 5, h: 17 })).join("")}${arch({ cx: 22, base: 90, r: 5, h: 17 })}`,
	),
	fine(smoke(64, 24)),
]
/** Terraces of fitted stone, with spouts that fall from basin to basin. */
const STONE_BASINS: Glyph = [
	wall(taper({ x: 16, top: 30, w: 68, base: 50, inset: 4 })),
	wall(taper({ x: 9, top: 48, w: 82, base: 70, inset: 4 })),
	wall(taper({ x: 2, top: 68, w: 96, base: 92, inset: 4 })),
	roof("M38 54L62 54L64 62L36 62ZM30 76L70 76L74 86L26 86Z"),
	line("M47 34L47 54M53 34L53 54M44 62L44 76M50 62L50 76M56 62L56 76"),
	fine(
		"M24 40L40 40M60 40L76 40M18 58L30 58M70 58L82 58M12 78L22 78M78 78L88 78",
	),
]

const STYLES: CivicDrawings = {
	yurt: HAMMAM,
	tibetan: HOT_SPRING,
	andean: STONE_BASINS,
	gabled: STEWS,
	mediterranean: THERMAE,
	domed: HAMMAM,
	towerhouse: HAMMAM,
	pagoda: HOT_SPRING,
	japanese: HOT_SPRING,
	indic: STEPPED_TANK,
	stilted: STEPPED_TANK,
	onion: LOG_BATHHOUSE,
	norse: LOG_BATHHOUSE,
	pyramid: SWEAT_HOUSE,
	lodge: SWEAT_HOUSE,
}

export const BATHHOUSE_GLYPHS = { styles: STYLES, ancient: THERMAE }
