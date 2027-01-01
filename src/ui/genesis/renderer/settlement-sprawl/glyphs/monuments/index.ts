import { SHAPES } from "@/ui/genesis/renderer/settlement-icons/shapes"
import { PARTS } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/parts"
import type { Glyph } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/types"
import { WONDER_PENS } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/wonders/pens"
import type { MonumentKind } from "@/ui/genesis/renderer/settlement-sprawl/layout/types"
import type { SettlementStyle } from "@/ui/genesis/shared/settlement-styles/types"

const { arch, box, hip } = SHAPES
const { wall, roof, line, fine } = PARTS
const { oval } = WONDER_PENS

/** A round of seats seen from above its near side. */
const AMPHITHEATRE: Glyph = [
	wall("M5 54A45 21 0 0 1 95 54L95 69A45 21 0 0 1 5 69Z"),
	roof(oval({ cx: 50, cy: 54, rx: 36, ry: 15 })),
	wall(oval({ cx: 50, cy: 57, rx: 20, ry: 7 })),
	line(
		`M5 54A45 21 0 0 0 95 54${[
			[14, 78],
			[26, 84],
			[38, 87],
			[50, 88],
			[62, 87],
			[74, 84],
			[86, 78],
		]
			.map(([cx, base]) => arch({ cx, base, r: 3.2, h: 8 }))
			.join("")}`,
	),
	fine("M28 43L37 52M50 39L50 50M72 43L63 52M16 56L30 57M84 56L70 57"),
]

/** An alley between two sloping banks, with a ring on each and a shrine at the end. */
const BALL_COURT: Glyph = [
	wall(box({ x: 38, top: 30, w: 24, base: 46 })),
	roof(box({ x: 34, top: 22, w: 32, base: 33 })),
	wall("M33 90L38 46L62 46L67 90Z"),
	wall("M6 90L20 46L38 46L33 90Z"),
	wall("M94 90L80 46L62 46L67 90Z"),
	line("M17 90L27 46M83 90L73 46M47 46L47 37L53 37L53 46"),
	line("M37 68a3.4 3.4 0 1 1 -0.1 0ZM63.2 68a3.4 3.4 0 1 1 -0.1 0Z"),
	fine("M11 74L35 74M15 61L36 61M89 74L65 74M85 61L64 61"),
]

/** Lists for the joust: a fenced ground with a rail down the middle and a stand. */
const LISTS: Glyph = [
	wall(box({ x: 30, top: 44, w: 40, base: 62 })),
	roof(hip({ cx: 50, base: 46, r: 27, h: 15, ridge: 19 })),
	wall("M5 90L17 60L83 60L95 90Z"),
	line(
		"M17 76L83 76M17 76L17 70M39 76L39 70M61 76L61 70M83 76L83 70M17 70L83 70M12 60L12 32M88 60L88 32",
	),
	roof("M12 32L26 37L12 42ZM88 32L74 37L88 42Z"),
	fine("M38 50L38 58M46 50L46 58M54 50L54 58M62 50L62 58"),
]

/** A fenced ring for races and wrestling, with pennants around it. */
const RING: Glyph = [
	wall(oval({ cx: 50, cy: 68, rx: 44, ry: 20 })),
	line(
		`${oval({ cx: 50, cy: 68, rx: 31, ry: 12 })}M6 68L6 56M19 54L19 42M50 48L50 34M81 54L81 42M94 68L94 56M22 84L22 74M50 88L50 78M78 84L78 74`,
	),
	roof("M19 42L30 46L19 50ZM50 34L61 38L50 42ZM81 42L92 46L81 50Z"),
]

const ARENAS: Partial<Record<SettlementStyle, Glyph>> = {
	mediterranean: AMPHITHEATRE,
	domed: AMPHITHEATRE,
	pyramid: BALL_COURT,
	lodge: BALL_COURT,
	pueblo: BALL_COURT,
	gabled: LISTS,
	onion: LISTS,
}

/** The same in every style. */
const SHARED: Record<Exclude<MonumentKind, "arena">, Glyph> = {
	stall: [
		wall("M20 90L20 74L80 74L80 90Z"),
		line("M18 58L18 90M82 58L82 90"),
		roof("M10 60L24 36L76 36L90 60Z"),
		line("M36 37L29 59M50 37L50 59M64 37L71 59"),
	],
	well: [
		line("M28 72L28 40M72 72L72 40"),
		wall("M20 72L20 84Q50 98 80 84L80 72Z"),
		wall(oval({ cx: 50, cy: 72, rx: 30, ry: 9 })),
		roof(hip({ cx: 50, base: 44, r: 38, h: 24, ridge: 10 })),
		line("M50 44L50 70"),
	],
}

const arenaOf = (style: SettlementStyle): Glyph => ARENAS[style] ?? RING

export const MONUMENT_GLYPHS = { shared: SHARED, arenaOf }
