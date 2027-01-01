import { SHAPES } from "@/ui/genesis/renderer/settlement-icons/shapes"
import { PARTS } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/parts"
import type { Glyph } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/types"
import type { MonumentKind } from "@/ui/genesis/renderer/settlement-sprawl/layout/types"
import type { SettlementStyle } from "@/ui/genesis/shared/settlement-styles/types"

const { arch, box, cone, dome, hip, taper } = SHAPES
const { wall, roof, line, fine } = PARTS

const oval = (cx: number, cy: number, rx: number, ry: number): string =>
	`M${cx - rx} ${cy}A${rx} ${ry} 0 0 1 ${cx + rx} ${cy}A${rx} ${ry} 0 0 1 ${cx - rx} ${cy}Z`
const tree = (x: number, y: number, r: number): string =>
	`M${x - r} ${y}Q${x - 1.3 * r} ${y - 1.1 * r} ${x - 0.4 * r} ${y - 1.4 * r}Q${x + 0.2 * r} ${y - 2.1 * r} ${x + 0.7 * r} ${y - 1.3 * r}Q${x + 1.4 * r} ${y - 0.9 * r} ${x + r} ${y}Z`

/** A round of seats seen from above its near side. */
const AMPHITHEATRE: Glyph = [
	wall("M5 54A45 21 0 0 1 95 54L95 69A45 21 0 0 1 5 69Z"),
	roof(oval(50, 54, 36, 15)),
	wall(oval(50, 57, 20, 7)),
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
	wall(oval(50, 68, 44, 20)),
	line(
		`${oval(50, 68, 31, 12)}M6 68L6 56M19 54L19 42M50 48L50 34M81 54L81 42M94 68L94 56M22 84L22 74M50 88L50 78M78 84L78 74`,
	),
	roof("M19 42L30 46L19 50ZM50 34L61 38L50 42ZM81 42L92 46L81 50Z"),
]

const ARENAS: Partial<Record<SettlementStyle, Glyph>> = {
	mediterranean: AMPHITHEATRE,
	domed: AMPHITHEATRE,
	pyramid: BALL_COURT,
	lodge: BALL_COURT,
	pueblo: BALL_COURT,
	rockcut: AMPHITHEATRE,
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
		wall(oval(50, 72, 30, 9)),
		roof(hip({ cx: 50, base: 44, r: 38, h: 24, ridge: 10 })),
		line("M50 44L50 70"),
	],
	cistern: [
		wall(box({ x: 14, top: 58, w: 42, base: 90 })),
		roof(dome({ cx: 35, base: 59, r: 23, h: 22 })),
		wall("M56 90L56 76L90 76L90 90Z"),
		line(`${arch({ cx: 35, base: 90, r: 7, h: 20 })}M62 82L84 82`),
	],
	greatPyramid: [
		wall("M66 62L82 38L98 62Z"),
		roof("M82 38L98 62L88 62Z"),
		wall("M2 90L46 16L90 90Z"),
		roof("M46 16L90 90L64 90Z"),
		fine(
			"M39 28L50 28M32 40L53 40M25 52L55 52M18 64L58 64M11 76L61 76M46 28L46 40M39 40L39 52M48 52L48 64M32 52L32 64M25 64L25 76M41 64L41 76M52 76L52 90M34 76L34 90M17 76L17 90",
		),
		line("M28 90L28 82L34 82L34 90"),
	],
	colossus: [
		wall(taper({ x: 27, top: 76, w: 46, base: 90, inset: 4 })),
		wall("M42 76L44 52L58 52L60 76L53 76L51 60L49 76Z"),
		wall("M40 33Q50 27 61 33L58 54L43 54Z"),
		roof("M42 50L59 50L62 64L40 64Z"),
		wall("M41 33L33 48L39 54L43 51L39 47L45 39Z"),
		wall("M58 32L68 15L73 18L63 38Z"),
		wall(oval(50, 21, 6.5, 7)),
		roof("M67 15Q64 7 72 1Q79 8 74 17Z"),
		line("M44 15L40 9M48 13L46 6M53 13L55 6M57 16L62 11"),
		fine("M46 52L45 63M51 52L51 63M56 52L57 63M50 33L50 47"),
	],
	greatLight: [
		wall(taper({ x: 14, top: 80, w: 72, base: 90, inset: 2 })),
		wall(taper({ x: 27, top: 46, w: 46, base: 81, inset: 5 })),
		wall(taper({ x: 37, top: 27, w: 26, base: 47, inset: 3 })),
		wall(box({ x: 43, top: 16, w: 14, base: 28 })),
		roof("M42 16Q40 7 50 1Q60 7 58 16Z"),
		line(
			`${arch({ cx: 50, base: 81, r: 5, h: 14 })}M29 62L71 62M40 52L40 57M50 52L50 57M60 52L60 57M50 33L50 40M39 68L39 73M61 68L61 73`,
		),
		fine("M34 12L24 7M34 18L22 19M66 12L76 7M66 18L78 19"),
	],
	gardens: [
		roof(`${tree(36, 27, 6)}${tree(50, 24, 8)}${tree(64, 27, 6)}`),
		wall(taper({ x: 30, top: 26, w: 40, base: 46, inset: 2 })),
		roof(`${tree(23, 47, 6)}${tree(77, 47, 6)}`),
		wall(taper({ x: 17, top: 46, w: 66, base: 67, inset: 2 })),
		roof(`${tree(11, 68, 6)}${tree(89, 68, 6)}`),
		wall(taper({ x: 4, top: 67, w: 92, base: 90, inset: 2 })),
		line(
			`${[14, 30, 70, 86].map((cx) => arch({ cx, base: 90, r: 5, h: 15 })).join("")}${[26, 74].map((cx) => arch({ cx, base: 67, r: 4, h: 13 })).join("")}M46 30L45 90M54 30L55 90M36 46L36 37M64 46L64 37`,
		),
		fine("M49 34L49 86M52 38L52 90"),
	],
	giantStatue: [
		roof(oval(50, 27, 21, 23)),
		wall(taper({ x: 12, top: 80, w: 76, base: 90, inset: 5 })),
		wall("M16 80Q12 68 30 66L70 66Q88 68 84 80Z"),
		wall("M33 69Q28 44 42 39L58 39Q72 44 67 69Z"),
		wall(oval(50, 27, 11, 13)),
		wall(oval(50, 13, 5, 4)),
		line(
			"M36 69Q50 76 64 69M44 69Q50 63 56 69M39 27L39 33M61 27L61 33M45 28L48 28M52 28L55 28M47 34Q50 36 53 34",
		),
		fine("M40 42Q48 54 62 60M46 40Q54 50 65 53M26 74L40 77M74 74L60 77"),
	],
	stoneCircle: [
		...[
			[26, 60],
			[46, 56],
			[66, 60],
		].flatMap(([x, base]) => [
			wall(box({ x: x - 7, top: base - 18, w: 5, base })),
			wall(box({ x: x + 3, top: base - 18, w: 5, base })),
			wall(box({ x: x - 9, top: base - 23, w: 19, base: base - 17 })),
		]),
		wall("M4 76L5 54L12 53L13 76Z"),
		wall("M86 76L87 52L94 54L95 76Z"),
		wall(box({ x: 42, top: 70, w: 16, base: 76 })),
		wall("M18 88L19 62L27 61L28 88Z"),
		wall("M72 88L72 62L80 61L82 88Z"),
		wall(box({ x: 38, top: 68, w: 7, base: 90 })),
		wall(box({ x: 56, top: 68, w: 7, base: 90 })),
		wall(box({ x: 35, top: 61, w: 31, base: 69 })),
		fine("M25 66L25 84M79 66L79 84M43 73L43 86M61 73L61 86"),
	],
	greatTower: [
		wall(box({ x: 56, top: 60, w: 38, base: 90 })),
		roof("M56 60L60 42L88 42L96 60Z"),
		wall(box({ x: 30, top: 44, w: 24, base: 90 })),
		wall(box({ x: 33, top: 28, w: 18, base: 45 })),
		roof(cone({ cx: 42, base: 29, r: 11, h: 27 })),
		wall(box({ x: 10, top: 66, w: 20, base: 90 })),
		roof("M8 66L15 52L30 52L30 66Z"),
		line(
			`${arch({ cx: 42, base: 90, r: 6, h: 20 })}${arch({ cx: 42, base: 42, r: 3.5, h: 10 })}M42 50a5 5 0 1 1 -0.1 0ZM30 44L30 36M54 44L54 36M42 2L42 0M64 68L64 80M73 68L73 80M82 68L82 80M90 68L90 80M17 73L17 82M24 73L24 82`,
		),
		fine(
			"M45 12L47 26M49 48L49 62M49 72L49 86M66 45L62 57M75 45L74 57M84 45L87 57",
		),
	],
}

const arenaOf = (style: SettlementStyle): Glyph => ARENAS[style] ?? RING

export const MONUMENT_GLYPHS = { shared: SHARED, arenaOf }
