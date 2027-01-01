import { SHAPES } from "@/ui/genesis/renderer/settlement-icons/shapes"
import { PARTS } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/parts"
import type { Glyph } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/types"
import type { CampKind } from "@/ui/genesis/renderer/settlement-sprawl/layout/types"
import type { SettlementStyle } from "@/ui/genesis/shared/settlement-styles/types"

const { arch, box, cone, dome, eaves, peak } = SHAPES
const { wall, roof, line, fine, dark } = PARTS

/** Standing on the line at 90. */
const SHARED: Record<CampKind, Glyph> = {
	// A ridge tent seen from a little to one side.
	tent: [
		roof("M34 44L72 50L94 90L62 90Z"),
		wall("M6 90L34 44L62 90Z"),
		dark("M24 90L34 60L44 90Z"),
		fine("M52 54L72 84M62 55L80 84M34 44L34 34"),
	],
	pavilion: [
		wall(box({ x: 22, top: 58, w: 56, base: 90 })),
		roof(peak({ cx: 50, base: 60, r: 38, h: 38 })),
		dark(arch({ cx: 50, base: 90, r: 9, h: 24 })),
		line("M50 22L50 6"),
		dark("M50 6L70 11L50 16Z"),
		fine(
			"M22 60Q26 66 31 60Q35 66 41 60Q45 66 50 60Q55 66 59 60Q65 66 69 60Q74 66 78 60M30 68L30 88M70 68L70 88",
		),
	],
	campfire: [
		line("M32 90L68 80M32 80L68 90"),
		roof(
			"M50 40Q66 62 62 74Q58 84 50 84Q40 84 38 74Q36 62 44 56Q44 64 48 64Q54 58 50 40Z",
		),
		dark("M50 66Q57 75 50 82Q43 76 50 66Z"),
		fine("M52 32Q44 26 52 18Q58 12 52 5"),
	],
	standard: [
		line("M34 90L34 6M26 90L42 90"),
		dark("M34 10Q50 4 62 12Q74 20 90 12L80 30L92 46Q74 54 62 44Q50 36 34 44Z"),
	],
	arms: [
		line("M30 90L58 12M70 90L42 12M50 90L50 8"),
		dark("M58 12L56 24L63 22ZM42 12L37 22L44 24ZM50 4L46 18L54 18Z"),
		roof("M36 62Q50 54 64 62Q66 80 50 90Q34 80 36 62Z"),
		line("M50 60L50 86M38 70L62 70"),
	],
}

const bell: Glyph = [
	wall(cone({ cx: 50, base: 74, r: 34, h: 48 })),
	wall(box({ x: 18, top: 72, w: 64, base: 90 })),
	roof(cone({ cx: 50, base: 74, r: 36, h: 48 })),
	dark("M40 90L50 66L60 90Z"),
	line("M50 26L50 14"),
	fine("M50 28L34 72M50 28L66 72"),
]

const yurt: Glyph = [
	wall(box({ x: 14, top: 62, w: 72, base: 90 })),
	roof(dome({ cx: 50, base: 64, r: 39, h: 28 })),
	line("M42 36L58 36M41 90L41 70L59 70L59 90M14 74L41 74M59 74L86 74"),
	fine("M22 64L28 74L36 64M64 64L72 74L80 64M22 78L28 88M30 78L22 88"),
]

const blackTent: Glyph = [
	line("M4 90L18 62M96 90L82 62M18 62L18 48M82 62L82 48"),
	dark("M18 62Q34 50 50 58Q66 50 82 62L82 68Q66 60 50 66Q34 60 18 68Z"),
	wall("M18 68Q34 60 50 66Q66 60 82 68L86 90L14 90Z"),
	dark("M42 90L50 72L58 90Z"),
	fine("M24 72L22 88M32 70L31 88M68 70L69 88M76 72L78 88"),
]

const tipi: Glyph = [
	wall("M20 90L50 26L80 90Z"),
	line("M50 26L38 8M50 26L50 6M50 26L62 8"),
	roof("M42 43L50 26L58 43Q50 48 42 43Z"),
	dark("M42 90L50 68L58 90Z"),
	fine("M30 72L40 76L48 72M54 72L62 76L70 72"),
]

const canopy: Glyph = [
	wall(box({ x: 22, top: 60, w: 56, base: 90 })),
	roof(eaves({ cx: 50, base: 62, r: 44, h: 30, ridge: 8 })),
	dark("M40 90L44 66L56 66L60 90Z"),
	line("M50 32L50 16M50 16L64 20L50 24"),
	fine("M30 66L30 88M70 66L70 88M38 44L32 58M62 44L68 58"),
]

// A curtain on posts around the commander, as in a Japanese war camp.
const curtain: Glyph = [
	line("M12 90L12 44M50 90L50 44M88 90L88 44"),
	wall("M8 52Q30 58 50 52Q70 58 92 52L92 84Q70 90 50 84Q30 90 8 84Z"),
	line("M31 64a7 7 0 1 1 -0.1 0ZM69 64a7 7 0 1 1 -0.1 0Z"),
	fine("M8 60Q30 66 50 60Q70 66 92 60"),
	roof("M50 44L50 14L70 14L70 40Z"),
]

const shelter: Glyph = [
	roof("M10 90Q14 40 50 34Q86 40 90 90Z"),
	dark(arch({ cx: 50, base: 90, r: 13, h: 30 })),
	fine(
		"M22 66L18 80M32 50L26 66M44 42L40 52M56 42L60 52M68 50L74 66M78 66L82 80M50 34L50 24M44 26L56 26",
	),
]

type Tents = Partial<Record<CampKind, Glyph>>

/** Styles that camp unlike the gabled ones, whose ridge tents and pavilions are the shared drawings. */
const TENTS: Partial<Record<SettlementStyle, Tents>> = {
	mediterranean: { tent: bell },
	domed: { tent: bell },
	mudbrick: { tent: bell },
	indic: { tent: bell },
	yurt: { tent: yurt, pavilion: yurt },
	tibetan: { tent: blackTent },
	lodge: { tent: tipi },
	arctic: { tent: tipi },
	pagoda: { tent: canopy, pavilion: canopy },
	japanese: { pavilion: curtain },
	thatched: { tent: shelter },
	stilted: { tent: shelter },
	polynesian: { tent: shelter },
	pueblo: { tent: shelter },
	pyramid: { tent: shelter },
}

export const CAMP_GLYPHS = { shared: SHARED, tents: TENTS }
