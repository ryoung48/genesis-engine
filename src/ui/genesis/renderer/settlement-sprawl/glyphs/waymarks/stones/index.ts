import { SHAPES } from "@/ui/genesis/renderer/settlement-icons/shapes"
import { PARTS } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/parts"
import type { Glyph } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/types"

const { box, cone, dome } = SHAPES
const { wall, roof, line, fine, dark } = PARTS

const oval = (cx: number, cy: number, rx: number, ry: number): string =>
	`M${cx - rx} ${cy}A${rx} ${ry} 0 0 1 ${cx + rx} ${cy}A${rx} ${ry} 0 0 1 ${cx - rx} ${cy}Z`

/** Rough stones, each given by its foot and its height. */
const stones = (spots: readonly (readonly [number, number, number])[]): Glyph =>
	spots.map(([x, y, tall]) => {
		const half = 1.5 + tall / 5.5
		return wall(
			`M${x - half} ${y}L${x - 0.8 * half} ${y - 0.85 * tall}L${x + 0.3 * half} ${y - tall}L${x + half} ${y}Z`,
		)
	})

/** Graves and stones that an older people left behind. */
const GLYPHS = {
	barrow: [
		wall("M3 90Q16 50 50 48Q84 50 97 90Z"),
		fine(
			"M66 56L80 74M74 58L88 80M58 54L70 70M82 66L92 84M22 72L28 66M34 62L40 58M14 84L19 78",
		),
		wall("M33 90L36 68L43 68L43 90Z M57 90L57 68L64 68L67 90Z"),
		dark(box({ x: 43, top: 72, w: 14, base: 90 })),
		wall("M32 70L35 61L65 61L68 70Z"),
	],
	mound: [
		wall("M4 90Q18 58 50 56Q82 58 96 90Z"),
		fine("M64 62L78 78M73 65L87 83M55 61L67 75M20 80L26 74M34 68L40 65"),
	],
	menhirs: [
		wall("M14 90L16 58L23 50L30 57L32 90Z"),
		wall("M40 90L41 36L49 24L58 33L61 90Z"),
		wall("M70 90L71 62L77 54L85 60L87 90Z"),
		fine("M54 38L56 86M50 50L52 80M27 62L28 86M81 66L82 86"),
	],
	ringStones: [
		...[
			[22, 62],
			[38, 55],
			[55, 53],
			[71, 57],
			[83, 65],
		].map(([x, y]) =>
			wall(
				`M${x - 5} ${y}L${x - 4} ${y - 17}L${x + 3} ${y - 19}L${x + 5} ${y}Z`,
			),
		),
		...[
			[11, 76],
			[24, 86],
			[42, 91],
			[61, 91],
			[79, 86],
			[91, 77],
		].map(([x, y]) =>
			wall(
				`M${x - 6} ${y}L${x - 5} ${y - 20}L${x + 2} ${y - 24}L${x + 6} ${y}Z`,
			),
		),
	],
	dolmen: [
		wall("M22 90L25 54L37 54L38 90Z M64 90L64 54L76 54L80 90Z"),
		dark("M40 86L41 58L62 58L62 86Z"),
		wall("M10 54L16 40L50 34L84 38L92 52L60 57Z"),
		fine("M62 42L70 52M72 42L80 51M71 60L73 86"),
	],
	runestone: [
		wall("M30 90L27 46Q30 20 52 16Q72 22 72 48L69 90Z"),
		line(
			"M37 82L36 48Q39 29 52 26Q63 30 63 48L61 82M50 40L50 74M50 44L57 50M50 54L43 60M50 62L57 68",
		),
	],
	statues: [
		...[20, 50, 80].map((x, k) => {
			const top = [44, 30, 48][k]
			return wall(
				`M${x - 12} 90L${x - 10} ${top + 26}L${x - 8} ${top + 22}L${x - 9} ${top}L${x + 8} ${top}L${x + 8} ${top + 22}L${x + 11} ${top + 26}L${x + 12} 90Z`,
			)
		}),
		line(
			[20, 50, 80]
				.map((x, k) => {
					const top = [44, 30, 48][k]
					return `M${x - 7} ${top + 8}L${x + 7} ${top + 8}M${x} ${top + 8}L${x - 2} ${top + 16}L${x + 2} ${top + 16}M${x - 4} ${top + 21}L${x + 4} ${top + 21}`
				})
				.join(""),
		),
	],
	longBarrow: [
		wall("M10 90L14 62Q44 46 78 62Q93 72 98 90Z"),
		fine("M60 60L72 78M70 63L82 82M80 69L90 86M50 58L60 74M40 64L46 60"),
		dark(box({ x: 12, top: 66, w: 22, base: 90 })),
		wall("M4 90L6 56L15 54L16 90Z M30 90L30 58L39 60L41 90Z"),
		wall("M2 62L5 51L40 53L43 63Z"),
	],
	cairn: [
		wall("M6 90Q14 62 34 48Q50 30 66 48Q86 62 94 90Z"),
		line(
			"M12 79Q20 70 30 79Q39 69 49 79Q59 70 68 79Q78 70 88 79M24 65Q32 57 41 65Q50 56 59 65Q68 57 76 65M37 52Q44 46 50 52Q57 46 63 52",
		),
	],
	/** A mound inside a bank and a ditch. */
	ringMound: [
		wall(oval(50, 74, 48, 19)),
		roof(oval(50, 74, 39, 14)),
		wall("M20 78Q28 47 50 45Q72 47 80 78Q50 88 20 78Z"),
		fine("M60 52L70 74M67 57L76 74M53 50L60 66M32 64L38 58"),
	],
	trilithon: [
		wall("M14 90L16 44L29 44L30 90Z M46 90L47 44L59 44L62 90Z"),
		wall("M8 45L10 32L64 29L68 44Z"),
		wall("M76 90L77 58L85 50L91 58L93 90Z"),
		fine("M24 50L25 86M54 50L56 86M86 60L87 86M56 34L60 41"),
	],
	/** Stones in rows that run away from the viewer. */
	alignment: stones(
		[
			[56, 15, 12],
			[72, 18, 17],
			[90, 21, 22],
		].flatMap(([y, gap, tall]) =>
			[-2, -1, 0, 1, 2].map(
				(k) => [50 + k * gap, y, tall - 2 * (Math.abs(k) % 2)] as const,
			),
		),
	),
	monolith: [
		wall("M33 90L36 34L47 8L59 16L66 48L68 90Z"),
		fine("M54 20L58 86M49 30L51 62M60 42L62 84"),
		wall("M16 90L18 80L28 79L31 90Z M72 90L74 82L84 81L87 90Z"),
	],
	/** Two stones of which one has come down. */
	fallen: [
		wall("M60 90L68 42L80 34L87 44L82 90Z"),
		wall("M4 90L7 77L50 70L56 79L54 90Z"),
		fine("M78 46L74 86M14 82L44 77M22 87L48 83"),
	],
	stela: [
		wall(box({ x: 20, top: 80, w: 60, base: 90 })),
		wall("M30 81L32 24Q50 8 68 24L70 81Z"),
		line(
			"M40 34a10 6 0 0 1 20 0M40 44L60 44M39 52L46 52M52 52L61 52M39 60L56 60M39 68L48 68M54 68L61 68",
		),
	],
	deerStone: [
		wall("M32 90L36 24L58 12L66 90Z"),
		line(
			"M48 26a4 4 0 1 1 -0.1 0ZM38 72L64 72M38 78L64 78M42 62L56 56L54 48L44 50M54 48L60 42M50 48L52 40",
		),
	],
	/** A Buddhist reliquary on steps. */
	chorten: [
		wall(box({ x: 14, top: 78, w: 72, base: 90 })),
		wall(box({ x: 23, top: 67, w: 54, base: 79 })),
		wall(dome({ cx: 50, base: 68, r: 21, h: 24 })),
		wall(box({ x: 41, top: 36, w: 18, base: 46 })),
		roof(cone({ cx: 50, base: 37, r: 8, h: 29 })),
		fine("M60 50L66 64M70 70L70 77M76 81L76 88"),
	],
	/** A grave ringed by stones in the outline of a ship. */
	shipStones: stones([
		[50, 62, 11],
		[34, 64, 12],
		[66, 64, 12],
		[19, 70, 15],
		[81, 70, 15],
		[6, 80, 30],
		[94, 80, 30],
		[21, 86, 16],
		[79, 86, 16],
		[36, 91, 17],
		[64, 91, 17],
		[50, 92, 17],
	]),
	greatStatue: [
		wall(box({ x: 16, top: 80, w: 68, base: 90 })),
		wall("M30 81L33 56L38 50L36 22L63 22L62 50L68 56L71 81Z"),
		roof("M37 22L36 8L63 8L62 22Z"),
		line("M38 31L61 31M50 31L46 42L54 42M43 48L57 48M36 62L42 78M65 62L59 78"),
	],
} satisfies Record<string, Glyph>

export const STONE_GLYPHS = { glyphs: GLYPHS }
