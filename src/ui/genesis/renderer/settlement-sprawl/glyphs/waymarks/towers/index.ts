import { SHAPES } from "@/ui/genesis/renderer/settlement-icons/shapes"
import { PARTS } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/parts"
import type { Glyph } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/types"
import type { SettlementStyle } from "@/ui/genesis/shared/settlement-styles/types"

const { arch, battlement, box, cone, dome, eaves, hip, palisade, taper } =
	SHAPES
const { wall, roof, line, fine, dark } = PARTS

const FLAME = "M50 19Q41 13 50 2Q59 13 50 19Z"
const BASKET = line("M42 18L45 27L55 27L58 18Z")

const STONE_TOWER: Glyph = [
	wall(taper({ x: 34, top: 40, w: 32, base: 90, inset: 3 })),
	wall(battlement({ x: 31, top: 28, w: 38, base: 44, teeth: 4, tooth: 6 })),
	BASKET,
	line(`${FLAME}M50 54L50 62M44 90L44 76L55 76L55 90`),
	fine("M60 48L62 88M56 48L57 70"),
]
const TIMBER_TOWER: Glyph = [
	line(
		"M34 52L26 90M66 52L74 90M31 66L69 66M29 78L71 78M33 56L72 88M67 56L28 88",
	),
	wall(box({ x: 28, top: 38, w: 44, base: 52 })),
	line("M36 24L36 38M64 24L64 38M39 38L39 52M50 38L50 52M61 38L61 52"),
	roof(cone({ cx: 50, base: 25, r: 30, h: 19 })),
]
const BEACON_TOWER: Glyph = [
	wall(taper({ x: 22, top: 46, w: 56, base: 90, inset: 8 })),
	wall(battlement({ x: 27, top: 37, w: 46, base: 48, teeth: 5, tooth: 5 })),
	wall(box({ x: 38, top: 24, w: 24, base: 41 })),
	roof(eaves({ cx: 50, base: 27, r: 25, h: 18, ridge: 9 })),
	line("M43 90L43 75L56 75L56 90M28 62L72 62"),
	fine("M66 52L70 86M61 66L63 88"),
]
const MUD_TOWER: Glyph = [
	wall(taper({ x: 28, top: 30, w: 44, base: 90, inset: 9 })),
	line(
		"M34 40L27 40M66 40L73 40M32 54L25 54M68 54L75 54M50 42L50 51M44 90L44 76L55 76L55 90",
	),
	BASKET,
	line(FLAME),
	fine("M60 36L66 88"),
]
const DOMED_TOWER: Glyph = [
	wall(taper({ x: 33, top: 38, w: 34, base: 90, inset: 4 })),
	wall(box({ x: 32, top: 32, w: 36, base: 41 })),
	line("M39 32L39 22M61 32L61 22"),
	roof(dome({ cx: 50, base: 23, r: 16, h: 14 })),
	line(`M50 9L50 3M50 50L50 59${arch({ cx: 50, base: 90, r: 5, h: 15 })}`),
	fine("M59 46L62 88"),
]
const BANDED_TOWER: Glyph = [
	wall(taper({ x: 26, top: 28, w: 48, base: 90, inset: 8 })),
	roof(box({ x: 31, top: 21, w: 38, base: 33 })),
	line(
		"M50 21L50 4L64 9L50 14M44 44L56 44M43 58L57 58M44 90L44 76L55 76L55 90",
	),
	fine("M61 38L67 88"),
]

const RUBBLE: Glyph = [
	wall("M8 90L14 76L26 72L34 80L32 90Z"),
	wall("M30 90L34 66L44 70L46 56L56 62L58 74L66 78L68 90Z"),
	wall("M64 90L72 80L86 78L94 90Z"),
	roof("M40 90L48 80L58 90Z"),
	line("M46 72L58 74M36 82L44 82"),
	fine("M20 78L24 90M74 82L78 90"),
]
const SCAFFOLD: Glyph = [
	wall(taper({ x: 30, top: 58, w: 40, base: 90, inset: 2 })),
	wall("M32 58L32 48L44 48L44 54L56 54L56 44L68 44L68 58Z"),
	line(
		"M22 90L22 22M78 90L78 22M22 70L78 70M22 38L78 38M22 70L78 38M50 38L50 16L72 22M72 22L72 30",
	),
	roof(box({ x: 66, top: 30, w: 12, base: 37 })),
	fine("M22 38L30 24M78 38L70 26"),
]

const WATCHTOWERS: Record<SettlementStyle, Glyph> = {
	gabled: STONE_TOWER,
	mediterranean: STONE_TOWER,
	onion: TIMBER_TOWER,
	domed: DOMED_TOWER,
	mudbrick: MUD_TOWER,
	thatched: TIMBER_TOWER,
	pagoda: BEACON_TOWER,
	indic: DOMED_TOWER,
	stilted: TIMBER_TOWER,
	yurt: MUD_TOWER,
	pyramid: STONE_TOWER,
	lodge: TIMBER_TOWER,
	norse: TIMBER_TOWER,
	japanese: BEACON_TOWER,
	tibetan: BANDED_TOWER,
	polynesian: TIMBER_TOWER,
	pueblo: MUD_TOWER,
	towerhouse: MUD_TOWER,
	andean: STONE_TOWER,
	arctic: TIMBER_TOWER,
}

const ROUND_TOWER: Glyph = [
	line("M50 10L50 2L62 5L50 9"),
	wall(taper({ x: 34, top: 40, w: 32, base: 90, inset: 2 })),
	wall(box({ x: 29, top: 32, w: 42, base: 46 })),
	roof(cone({ cx: 50, base: 34, r: 27, h: 25 })),
	line("M48 54L48 62M43 90L43 76L54 76L54 90"),
	fine("M60 50L62 88M39 36L39 43M50 36L50 43M61 36L61 43"),
]
const PLATFORM_TOWER: Glyph = [
	line(
		"M30 46L25 90M70 46L75 90M28 68L72 68M45 46L45 90M56 46L56 90M45 56L56 56M45 66L56 66M45 76L56 76M45 84L56 84",
	),
	BASKET,
	line(FLAME),
	wall(palisade({ x: 23, top: 26, w: 54, base: 48, teeth: 6, tooth: 6 })),
]
const TIERED_TOWER: Glyph = [
	wall(taper({ x: 32, top: 62, w: 36, base: 90, inset: 2 })),
	roof(eaves({ cx: 50, base: 65, r: 29, h: 13, ridge: 14 })),
	wall(box({ x: 38, top: 42, w: 24, base: 54 })),
	roof(eaves({ cx: 50, base: 45, r: 24, h: 12, ridge: 11 })),
	wall(box({ x: 42, top: 24, w: 16, base: 34 })),
	roof(eaves({ cx: 50, base: 26, r: 19, h: 16, ridge: 3 })),
	line("M45 90L45 76L55 76L55 90"),
]
const SQUARE_TOWER: Glyph = [
	wall(battlement({ x: 33, top: 22, w: 34, base: 58, teeth: 3, tooth: 7 })),
	wall(battlement({ x: 21, top: 50, w: 58, base: 90, teeth: 5, tooth: 6 })),
	dark(arch({ cx: 47, base: 90, r: 6, h: 18 })),
	line("M45 37L45 45M55 37L55 45M31 66L31 73M66 66L66 73"),
	fine("M72 62L72 86"),
]
const SLENDER_TOWER: Glyph = [
	line("M50 9L50 2"),
	wall(taper({ x: 37, top: 24, w: 26, base: 90, inset: 4 })),
	roof(dome({ cx: 50, base: 25, r: 11, h: 17 })),
	wall(box({ x: 33, top: 35, w: 34, base: 42 })),
	wall(box({ x: 28, top: 74, w: 44, base: 90 })),
	line("M50 50L50 58M50 64L50 70M45 90L45 80L55 80L55 90"),
	fine("M57 46L59 72"),
]
const TALL_BANDED_TOWER: Glyph = [
	line("M38 12L38 3M62 12L62 3"),
	wall(taper({ x: 31, top: 18, w: 38, base: 90, inset: 7 })),
	roof(box({ x: 34, top: 11, w: 32, base: 21 })),
	line("M50 30L50 37M50 46L50 53M50 62L50 69M44 90L44 78L56 78L56 90"),
	fine("M58 26L63 88M39 42L61 42M37 58L63 58"),
]
const STEPPED_TOWER: Glyph = [
	wall(taper({ x: 12, top: 71, w: 76, base: 90, inset: 5 })),
	wall(taper({ x: 23, top: 53, w: 54, base: 72, inset: 4 })),
	wall(box({ x: 37, top: 36, w: 26, base: 54 })),
	roof(hip({ cx: 50, base: 38, r: 18, h: 14, ridge: 11 })),
	line(
		"M42 90L44 54M58 90L56 54M42 82L58 82M43 74L57 74M43 66L57 66M44 59L56 59",
	),
]

/** A second kind of watchtower for each style. */
const LOOKOUTS: Record<SettlementStyle, Glyph> = {
	gabled: ROUND_TOWER,
	mediterranean: SQUARE_TOWER,
	onion: PLATFORM_TOWER,
	domed: SLENDER_TOWER,
	mudbrick: SQUARE_TOWER,
	thatched: PLATFORM_TOWER,
	pagoda: TIERED_TOWER,
	indic: SLENDER_TOWER,
	stilted: PLATFORM_TOWER,
	yurt: PLATFORM_TOWER,
	pyramid: STEPPED_TOWER,
	lodge: PLATFORM_TOWER,
	norse: PLATFORM_TOWER,
	japanese: TIERED_TOWER,
	tibetan: TALL_BANDED_TOWER,
	polynesian: PLATFORM_TOWER,
	pueblo: SQUARE_TOWER,
	towerhouse: SQUARE_TOWER,
	andean: STEPPED_TOWER,
	arctic: PLATFORM_TOWER,
}

const SHARED = {
	rubble: RUBBLE,
	scaffold: SCAFFOLD,
	watchtower: STONE_TOWER,
	lookout: ROUND_TOWER,
	/** A fire on a frame, lit to pass on a warning. */
	beacon: [
		line("M28 90L42 50M72 90L58 50M34 74L66 74M34 74L62 60M66 74L38 60"),
		wall("M50 36Q30 27 42 12Q45 17 48 16Q48 8 54 3Q55 12 62 16Q70 28 50 36Z"),
		wall("M27 34L36 52L64 52L73 34Z"),
		line("M39 35L43 51M50 35L50 51M61 35L57 51"),
	],
	ruin: [
		wall("M28 90L32 50L38 44L42 51L47 30L56 24L60 38L66 42L71 90Z"),
		line("M44 90L44 76L55 76L55 90M51 46L51 55"),
		wall("M74 90L76 79L87 77L92 90Z M8 90L11 82L21 81L24 90Z"),
		fine("M62 48L65 86M34 62L41 62M36 70L42 70M56 66L62 66"),
	],
	/** A great square tower that is a castle by itself. */
	donjon: [
		line("M31 26L31 8L42 12L31 16"),
		wall(battlement({ x: 24, top: 24, w: 52, base: 90, teeth: 5, tooth: 6 })),
		wall(battlement({ x: 18, top: 18, w: 15, base: 90, teeth: 2, tooth: 6 })),
		wall(battlement({ x: 67, top: 18, w: 15, base: 90, teeth: 2, tooth: 6 })),
		dark(arch({ cx: 50, base: 90, r: 7, h: 20 })),
		line(
			"M43 40L43 48M57 40L57 48M43 57L43 64M57 57L57 64M25 34L25 41M75 34L75 41",
		),
		fine("M78 30L78 86M62 34L62 54M64 68L64 86"),
	],
} satisfies Record<string, Glyph>

export const TOWER_GLYPHS = {
	glyphs: SHARED,
	watchtowers: WATCHTOWERS,
	lookouts: LOOKOUTS,
}
