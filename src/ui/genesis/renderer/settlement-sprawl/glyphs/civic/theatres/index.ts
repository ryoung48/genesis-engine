import { SHAPES } from "@/ui/genesis/renderer/settlement-icons/shapes"
import type { CivicDrawings } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/civic/types"
import { PARTS } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/parts"
import type { Glyph } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/types"

const { box, cone, eaves, hip } = SHAPES
const { wall, roof, line, fine, oval, tree } = PARTS

/** A half round of seats cut into rising ground, with the stage before it. */
const HALF_ROUND: Glyph = [
	wall("M3 78A47 50 0 0 1 97 78Z"),
	roof("M14 78A36 38 0 0 1 86 78Z"),
	wall("M31 78A19 19 0 0 1 69 78Z"),
	line("M15 45L35 64M34 30L42 60M66 30L58 60M85 45L65 64"),
	fine("M8 78A42 44 0 0 1 92 78M22 78A28 29 0 0 1 78 78"),
	wall(box({ x: 20, top: 74, w: 60, base: 90 })),
	roof(box({ x: 17, top: 69, w: 66, base: 75 })),
	line(
		"M29 75L29 90M39 75L39 90M61 75L61 90M71 75L71 90M46 90L46 79L54 79L54 90",
	),
]
/** A round timbered playhouse, open to the sky over its yard. */
const PLAYHOUSE: Glyph = [
	wall("M14 48L14 77A36 13 0 0 0 86 77L86 48Z"),
	line(
		"M26 62L26 86M38 64L38 89M62 64L62 89M74 62L74 86M14 70A36 13 0 0 0 86 70M45 90L45 77L55 77L55 90",
	),
	roof(oval(50, 48, 43, 19)),
	wall(oval(50, 49, 26, 9)),
	wall(box({ x: 39, top: 28, w: 22, base: 46 })),
	roof(cone({ cx: 50, base: 30, r: 17, h: 15 })),
	line("M50 15L50 3"),
	roof("M50 3L63 7L50 11Z"),
	fine(
		"M13 52L22 51M24 60L31 55M40 65L43 58M60 65L57 58M76 60L69 55M87 52L78 51",
	),
]
/** A raised stage under sweeping eaves. */
const OPERA_STAGE: Glyph = [
	wall(box({ x: 28, top: 46, w: 44, base: 74 })),
	roof(eaves({ cx: 50, base: 50, r: 46, h: 20, ridge: 24 })),
	roof(eaves({ cx: 50, base: 32, r: 30, h: 20, ridge: 9 })),
	wall(box({ x: 14, top: 73, w: 72, base: 90 })),
	line(
		"M20 50L20 73M80 50L80 73M50 12L50 5M41 73L41 58Q50 51 59 58L59 73M14 79L86 79M43 90L45 79M57 90L55 79",
	),
]
/** A stage with a roof of its own and a covered way for the players, before a pine. */
const MASK_STAGE: Glyph = [
	wall(box({ x: 4, top: 58, w: 42, base: 80 })),
	roof("M2 60L8 50L46 50L46 60Z"),
	wall(box({ x: 46, top: 48, w: 44, base: 80 })),
	roof(eaves({ cx: 68, base: 50, r: 32, h: 16, ridge: 18 })),
	roof(cone({ cx: 68, base: 38, r: 19, h: 20 })),
	wall(box({ x: 42, top: 78, w: 52, base: 90 })),
	line(
		"M4 72L46 72M14 60L14 80M25 60L25 80M36 60L36 80M50 50L50 78M86 50L86 78M68 76L68 64",
	),
	roof(tree(68, 68, 7)),
	line("M4 80L4 88M18 80L18 88M32 80L32 88"),
]
/** A pillared dance hall under tiers of roof. */
const DANCE_HALL: Glyph = [
	wall(box({ x: 20, top: 56, w: 60, base: 82 })),
	roof(hip({ cx: 50, base: 60, r: 45, h: 17, ridge: 27 })),
	wall(box({ x: 32, top: 36, w: 36, base: 44 })),
	roof(hip({ cx: 50, base: 39, r: 30, h: 21, ridge: 11 })),
	wall(box({ x: 10, top: 81, w: 80, base: 90 })),
	line(
		"M28 60L28 81M39 60L39 81M61 60L61 81M72 60L72 81M42 18L42 11M50 18L50 9M58 18L58 11M44 90L45 81M56 90L55 81",
	),
	fine("M32 46L24 57M50 45L50 58M68 46L76 57"),
]
/** A great awning over a floor of packed earth, for singers and masked dancers. */
const TENT_STAGE: Glyph = [
	line("M14 90L14 50M86 90L86 50M34 76L34 90M66 76L66 90"),
	wall(box({ x: 26, top: 60, w: 48, base: 84 })),
	roof("M4 54Q28 48 40 22Q50 30 60 22Q72 48 96 54L90 62Q50 52 10 62Z"),
	wall(oval(50, 84, 36, 8)),
	line("M40 22L40 10M60 22L60 10M50 78L50 64M4 54L1 72M96 54L99 72"),
	roof("M40 10L29 14L40 18ZM60 10L71 14L60 18Z"),
	fine("M40 24L30 56M60 24L70 56"),
]

const STYLES: CivicDrawings = {
	yurt: TENT_STAGE,
	tibetan: TENT_STAGE,
	gabled: PLAYHOUSE,
	onion: PLAYHOUSE,
	mediterranean: HALF_ROUND,
	domed: HALF_ROUND,
	pagoda: OPERA_STAGE,
	japanese: MASK_STAGE,
	indic: DANCE_HALL,
	stilted: DANCE_HALL,
}

export const THEATRE_GLYPHS = { styles: STYLES, ancient: HALF_ROUND }
