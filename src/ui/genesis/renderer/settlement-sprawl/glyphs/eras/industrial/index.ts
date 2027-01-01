import { SHAPES } from "@/ui/genesis/renderer/settlement-icons/shapes"
import type { EraDrawings } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/eras/types"
import { PARTS } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/parts"
import type { Glyph } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/types"

const { arch, box, dome, hip, taper } = SHAPES
const { wall, roof, line, fine } = PARTS

/** Smoke in three puffs, drifting right from a chimney's mouth. */
const smoke = (x: number, y: number): string =>
	`M${x} ${y}q-2 -9 7 -8q2 -8 11 -4q9 -1 7 7`

const TERRACED: Glyph = [
	wall(box({ x: 22, top: 56, w: 56, base: 90 })),
	roof(hip({ cx: 50, base: 58, r: 33, h: 16, ridge: 24 })),
	wall(box({ x: 62, top: 32, w: 8, base: 44 })),
	line(
		"M32 90L32 74L42 74L42 90M52 68L60 68M66 68L72 68M52 80L60 80M66 80L72 80",
	),
]
const TENEMENT: Glyph = [
	wall(box({ x: 32, top: 34, w: 36, base: 90 })),
	wall(box({ x: 36, top: 18, w: 8, base: 34 })),
	roof(box({ x: 30, top: 28, w: 40, base: 36 })),
	line(
		`${[44, 56, 68].map((y) => `M39 ${y}L45 ${y}M55 ${y}L61 ${y}`).join("")}M45 90L45 78L55 78L55 90`,
	),
]
const ROW_HOUSES: Glyph = [
	wall(box({ x: 6, top: 60, w: 88, base: 90 })),
	roof("M4 60L12 46L88 46L96 60Z"),
	wall(
		"M20 46L20 34L28 34L28 46ZM48 46L48 34L56 34L56 46ZM76 46L76 34L84 34L84 46Z",
	),
	line(
		"M35 60L35 90M65 60L65 90M14 90L14 76L22 76L22 90M43 90L43 76L51 76L51 90M73 90L73 76L81 76L81 90M13 68L27 68M43 68L57 68M73 68L87 68",
	),
]
/** A mill with a saw-tooth roof and one tall chimney. */
const FACTORY: Glyph = [
	wall(taper({ x: 74, top: 14, w: 16, base: 90, inset: 3 })),
	wall(box({ x: 8, top: 62, w: 66, base: 90 })),
	roof("M8 62L8 46L30 62L30 46L52 62L52 46L74 62Z"),
	line(
		"M16 72L16 80M30 72L30 80M44 72L44 80M58 90L58 74L68 74L68 90M75 24L89 24",
	),
	fine(smoke(79, 14)),
]
const GREAT_WORKS: Glyph = [
	wall(taper({ x: 14, top: 18, w: 12, base: 90, inset: 2 })),
	wall(taper({ x: 74, top: 24, w: 12, base: 90, inset: 2 })),
	wall(box({ x: 22, top: 56, w: 56, base: 90 })),
	roof("M18 56L34 40L66 40L82 56Z"),
	line(
		`${[34, 50, 66].map((cx) => arch({ cx, base: 78, r: 5, h: 14 })).join("")}M44 90L44 82L56 82L56 90`,
	),
	fine(`${smoke(20, 18)}${smoke(80, 24)}`),
]
/** A station with an arched train shed and a clock tower. */
const STATION: Glyph = [
	wall(box({ x: 68, top: 30, w: 18, base: 90 })),
	roof("M65 30L77 14L89 30Z"),
	roof(dome({ cx: 38, base: 66, r: 32, h: 30 })),
	wall(box({ x: 6, top: 66, w: 64, base: 90 })),
	line(
		`${[18, 32, 46, 60].map((cx) => arch({ cx, base: 90, r: 5, h: 16 })).join("")}M77 36a5 5 0 1 1 -0.1 0ZM77 41L77 38M77 41L80 41M38 36L38 66M22 42L26 66M54 42L50 66`,
	),
]
const CHIMNEY: Glyph = [
	wall(box({ x: 30, top: 80, w: 40, base: 92 })),
	wall(taper({ x: 39, top: 20, w: 22, base: 80, inset: 5 })),
	roof(box({ x: 42, top: 14, w: 16, base: 20 })),
	line("M43 34L57 34M41 58L59 58"),
	fine(smoke(50, 13)),
]
const GASHOLDER: Glyph = [
	wall(box({ x: 22, top: 48, w: 56, base: 90 })),
	roof(dome({ cx: 50, base: 48, r: 28, h: 12 })),
	line(
		"M16 90L16 34M50 90L50 30M84 90L84 34M16 34L50 30L84 34M22 62L78 62M22 76L78 76",
	),
]
const LIGHTHOUSE: Glyph = [
	wall(taper({ x: 36, top: 30, w: 28, base: 92, inset: 6 })),
	roof("M38 18L50 8L62 18ZM42 58L58 58L59 72L41 72Z"),
	wall(box({ x: 41, top: 18, w: 18, base: 30 })),
	line("M36 30L64 30M50 22L50 27M66 22L82 16M66 26L84 28"),
]
const STEAMSHIP: Glyph = [
	line("M22 34L22 66M80 38L80 66M22 36L80 40"),
	wall(box({ x: 30, top: 60, w: 42, base: 72 })),
	roof("M38 60L40 36L50 36L50 60ZM56 60L58 38L68 38L68 60Z"),
	wall("M4 70L96 70L86 90L16 90Z"),
	line("M26 78L28 78M44 78L46 78M62 78L64 78M78 78L80 78"),
	fine(`${smoke(45, 34)}${smoke(63, 36)}`),
]
const STEAM_LAUNCH: Glyph = [
	wall(box({ x: 34, top: 62, w: 30, base: 78 })),
	roof(box({ x: 44, top: 44, w: 9, base: 62 })),
	wall("M10 76L90 76L80 92L20 92Z"),
	fine(smoke(48, 42)),
]

const GLYPHS: EraDrawings = {
	gable: TERRACED,
	gableLeft: TERRACED,
	long: FACTORY,
	tall: TENEMENT,
	terrace: ROW_HOUSES,
	market: STATION,
	belfry: CHIMNEY,
	windmill: GASHOLDER,
	watermill: GREAT_WORKS,
	lighthouse: LIGHTHOUSE,
	ship: STEAMSHIP,
	skiff: STEAM_LAUNCH,
}

export const INDUSTRIAL_GLYPHS = { glyphs: GLYPHS }
