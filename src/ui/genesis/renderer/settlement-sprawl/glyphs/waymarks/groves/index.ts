import { PARTS } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/parts"
import type { Glyph } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/types"

const { wall, roof, line, fine, dark, oval } = PARTS

const stump = (x: number, y: number, r: number) => [
	wall(
		`M${x - r * 1.4} ${y}Q${x - r} ${y - r * 0.4} ${x - r} ${y - r * 1.5}L${x + r} ${y - r * 1.5}Q${x + r} ${y - r * 0.4} ${x + r * 1.4} ${y}Z`,
	),
	roof(oval(x, y - r * 1.5, r, r * 0.42)),
	fine(oval(x, y - r * 1.5, r * 0.45, r * 0.18)),
]

/** What grows, or no longer grows, in the stranger corners of a forest. */
const GLYPHS = {
	/** Stumps of several sizes, with chips lying about. */
	stubs: [
		...stump(26, 66, 12),
		...stump(70, 74, 16),
		...stump(38, 90, 9),
		fine("M46 72l7 -3M52 86l8 2M88 88l6 -3M10 80l7 2"),
	],
	/** A trunk felled and left where it lay. */
	felledTrunk: [
		wall("M8 74L78 60Q86 62 88 74Q86 84 80 85L12 90Q4 84 8 74Z"),
		roof(oval(82, 73, 7, 12)),
		fine(oval(82, 73, 3, 5)),
		line("M30 70L26 56L18 50M50 66L58 52M26 56L30 46"),
		fine("M20 82L44 79M52 76L70 73"),
	],
	/** A dead tree that has twisted as it grew, its arms ending in claws. */
	gnarled: [
		dark(
			"M34 91Q46 84 44 68Q34 56 42 44Q30 40 22 26L14 24L23 22L18 10L28 22Q34 34 46 34Q44 22 52 12L50 4L57 11L66 6L58 16Q52 24 55 36Q66 34 70 24L68 14L75 23L88 20L76 28Q70 44 55 47Q50 58 56 70Q56 84 68 91L55 88L50 92L46 86Z",
		),
		line("M42 44L26 48L18 58M70 30L84 40L94 38"),
		fine("M26 48L22 40M84 40L86 50"),
	],
	/** A broad dead trunk with a face in its hollows. */
	hollowOak: [
		wall(
			"M20 91Q32 82 30 62L22 40L8 30L26 34L24 14L36 32L46 36L50 8L56 34L68 30L80 10L76 34L94 28L76 44L70 62Q68 82 82 91L62 87L52 92L42 87Z",
		),
		dark(
			"M38 50Q44 44 48 54Q42 58 38 50ZM54 54Q58 44 64 50Q60 58 54 54ZM42 68Q52 60 60 68L56 78L52 72L48 78Z",
		),
		fine("M34 58L36 80M68 56L66 80M30 44L38 44"),
	],
	/** A bird that waits on a bare branch. */
	crow: [
		line("M12 82Q48 74 90 80M60 78L72 66M30 79L22 70"),
		dark(
			"M30 60L46 52Q50 38 62 40Q70 42 70 48L82 50L70 54Q66 68 52 68L32 74L40 64Z",
		),
		line("M50 68L48 78M58 66L58 77"),
	],
	/** One tall toadstool with a spotted cap. */
	mushroom: [
		wall("M40 90Q46 70 43 46L57 46Q54 70 62 90Q50 94 40 90Z"),
		roof("M10 50Q14 12 50 10Q86 12 90 50Q70 58 50 55Q30 58 10 50Z"),
		wall(oval(32, 34, 7, 5)),
		wall(oval(58, 23, 8, 5)),
		wall(oval(72, 40, 5, 4)),
		line("M40 62Q50 68 60 62"),
		fine("M18 51L40 47M30 54L44 48M70 54L56 48M82 51L62 47"),
	],
	/** A cap as broad as a roof, gilled underneath. */
	parasol: [
		wall("M44 90Q48 66 46 40L56 40Q54 66 60 90Z"),
		roof("M3 44Q24 18 50 16Q76 18 97 44Q74 38 50 40Q26 38 3 44Z"),
		wall("M3 44Q26 38 50 40Q74 38 97 44Q74 56 50 54Q26 56 3 44Z"),
		fine(
			"M14 45L44 50M26 42L46 49M38 41L49 49M86 45L58 50M74 42L55 49M62 41L52 49",
		),
		line("M45 66Q52 70 57 66"),
	],
	/** A family of pointed caps. */
	toadstools: [
		wall(
			"M20 90L23 64L31 64L34 90ZM48 91L50 56L60 56L64 91ZM74 91L75 72L82 72L84 91Z",
		),
		roof(
			"M10 68Q18 40 28 38Q38 44 44 68Q28 62 10 68ZM36 60Q44 24 56 22Q70 30 74 60Q56 52 36 60ZM66 75Q72 60 79 58Q88 62 92 75Q80 70 66 75Z",
		),
		fine("M20 60L24 48M48 48L54 32M74 70L78 63"),
	],
	/** Round puffballs, one burst open in a cloud of dust. */
	puffballs: [
		wall(oval(28, 76, 16, 14)),
		wall(oval(62, 80, 12, 11)),
		wall("M68 60Q66 44 80 46L84 52L88 45Q100 50 94 62Q82 74 68 60Z"),
		fine(
			"M20 72l3 -3M32 70l3 1M26 82l3 1M58 78l3 -2M80 38l0 -8M90 38l5 -6M72 38l-4 -7M84 26l0 -5M68 24l-3 -3",
		),
	],
} satisfies Record<string, Glyph>

export const GROVE_GLYPHS = { glyphs: GLYPHS }
