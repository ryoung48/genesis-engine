import { SHAPES } from "@/ui/genesis/renderer/settlement-icons/shapes"
import { PARTS } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/parts"
import type { Glyph } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/types"

const { arch, box, cone, taper } = SHAPES
const { wall, roof, line, fine, dark } = PARTS

const oval = (cx: number, cy: number, rx: number, ry: number): string =>
	`M${cx - rx} ${cy}A${rx} ${ry} 0 0 1 ${cx + rx} ${cy}A${rx} ${ry} 0 0 1 ${cx - rx} ${cy}Z`

/** What stands where ore and stone are dug. */
const GLYPHS = {
	mine: [
		wall("M4 90L12 72L22 66L28 48L40 40L49 22L60 31L68 46L80 54L86 72L96 90Z"),
		roof("M49 22L60 31L68 46L80 54L86 72L96 90L79 90L73 70L64 60L58 42Z"),
		line("M28 48L33 58M40 40L44 50M22 66L27 74"),
		dark(arch({ cx: 46, base: 90, r: 12, h: 26 })),
		line("M32 90L32 64L60 64L60 90M29 64L63 64"),
	],
	winch: [
		line("M26 90L42 42L58 90M42 42L78 90M32 74L52 74M34 66L64 72"),
		roof("M30 46L42 30L54 46Z"),
		wall("M42 60a9 9 0 1 1 -0.1 0Z"),
		line("M42 51L42 88"),
	],
	quarry: [
		wall("M3 90L10 67L19 60L25 43L40 36L53 24L66 31L75 45L86 53L90 71L98 90Z"),
		roof(
			"M20 90L22 73L32 73L34 59L44 59L46 46L65 46L66 59L75 59L76 73L84 73L86 90Z",
		),
		line("M32 73L76 73M44 59L66 59"),
		fine(
			"M40 73L40 88M54 73L54 84M68 73L68 88M50 59L50 70M60 59L60 70M55 46L55 56M12 80L17 71M21 60L26 54M85 60L89 72M70 36L77 50",
		),
	],
	blocks: [
		wall("M12 90L12 70L42 70L42 90Z M46 90L46 72L72 72L72 90Z"),
		wall("M26 70L26 52L56 52L56 70Z"),
		roof(
			"M42 70L50 64L50 84L42 90Z M72 72L80 66L80 84L72 90Z M56 52L64 46L64 64L56 70Z",
		),
		line("M26 52L34 46L64 46M46 72L54 66L80 66"),
	],
	crane: [
		line("M24 90L56 90M28 90L40 62L52 90M40 90L40 26M34 50L84 20M40 40L62 33"),
		wall("M30 76a10 10 0 1 1 -0.1 0Z"),
		line("M84 20L84 56M40 26L84 20"),
		wall(box({ x: 75, top: 56, w: 18, base: 70 })),
	],
	headframe: [
		line(
			"M24 90L42 30M70 90L54 30M35 54L61 54M30 72L66 72M35 54L66 72M61 54L30 72",
		),
		dark(box({ x: 38, top: 80, w: 20, base: 90 })),
		roof(cone({ cx: 48, base: 26, r: 20, h: 18 })),
		wall("M48 27a8 8 0 1 1 -0.1 0Z"),
		line("M48 43L48 80"),
		wall(box({ x: 66, top: 66, w: 30, base: 90 })),
		roof("M61 68L70 52L92 52L99 68Z"),
		line("M76 90L76 77L85 77L85 90"),
	],
	adit: [
		wall("M2 90Q8 66 26 60Q44 42 64 52Q90 60 98 90Z"),
		dark(arch({ cx: 42, base: 90, r: 10, h: 23 })),
		line("M30 90L30 66L54 66L54 90M27 66L57 66M38 90L35 97M47 90L49 97"),
		fine("M66 58L76 74M74 62L86 80M82 68L92 86M62 66L70 80M14 80L20 74"),
	],
	pit: [
		wall(oval(50, 68, 47, 24)),
		roof(oval(50, 70, 36, 17)),
		wall(oval(50, 72, 24, 10)),
		dark(oval(50, 74, 12, 4)),
		line(
			"M68 44L57 72M76 46L64 74M66 50L74 52M63 57L71 59M60 64L68 66M20 62L29 65M34 50L39 56",
		),
	],
	cart: [
		roof("M24 54Q32 38 43 43Q52 32 62 42Q73 41 77 54Z"),
		wall("M18 52L82 52L74 76L26 76Z"),
		wall("M34 72a9 9 0 1 1 -0.1 0ZM66 72a9 9 0 1 1 -0.1 0Z"),
		line("M6 90L94 90"),
	],
	furnace: [
		line("M50 30Q40 23 49 15Q58 8 51 2"),
		wall(box({ x: 37, top: 30, w: 26, base: 46 })),
		wall(taper({ x: 20, top: 44, w: 60, base: 90, inset: 12 })),
		dark(arch({ cx: 47, base: 90, r: 9, h: 22 })),
		fine("M62 50L72 86M56 50L60 64M34 56L44 56M28 72L36 72"),
	],
	spoil: [
		roof("M3 90L26 60L40 70L60 48L97 90Z"),
		fine("M60 54L66 84M66 62L80 84M26 66L32 86M44 70L48 86M54 62L54 78"),
	],
	cliff: [
		wall("M3 90L5 42L20 34L38 38L56 24L78 30L94 42L97 90Z"),
		roof("M14 90L14 74L38 74L38 58L64 58L64 43L84 43L86 90Z"),
		line("M38 74L85 74M64 58L85 58"),
		fine(
			"M26 76L26 88M38 76L38 88M52 76L52 88M68 76L68 88M50 60L50 72M64 60L64 72M76 60L76 72M74 45L74 56M8 54L14 50M44 42L50 36M72 34L78 38",
		),
	],
	cutting: [
		wall("M3 84L10 66L20 60L24 44L48 40L78 43L85 58L93 64L98 84L74 90L30 91Z"),
		roof("M14 79L24 64L31 50L70 49L78 63L87 78L66 84L32 84Z"),
		wall("M27 77L34 66L39 58L63 58L68 67L75 76L60 80L40 80Z"),
		roof("M39 75L44 67L59 67L64 74L54 77Z"),
		line("M31 50L39 58M70 49L63 58M24 64L34 66M78 63L68 67"),
		fine(
			"M44 50L45 57M56 50L56 57M46 59L47 66M55 59L55 66M12 74L18 70M86 68L91 76",
		),
	],
	drums: [
		wall("M8 90L8 70L48 70L48 90Z"),
		wall(oval(48, 80, 6, 10)),
		wall(box({ x: 62, top: 50, w: 28, base: 90 })),
		wall(oval(76, 50, 14, 5)),
		line("M62 64Q76 70 90 64M62 77Q76 83 90 77M22 70L22 90M35 70L35 90"),
	],
	/** Trunks piled up with their cut ends to the front. */
	logs: [
		roof("M33 42L54 32L92 72L92 82L80 90L68 42Z"),
		...[
			[20, 80],
			[40, 80],
			[60, 80],
			[30, 63],
			[50, 63],
			[40, 46],
		].flatMap(([x, y]) => [wall(oval(x, y, 10, 10)), fine(oval(x, y, 4, 4))]),
		fine("M56 48L74 42M66 62L84 58M74 76L90 72"),
	],
	stumps: [
		...[
			[30, 88, 1],
			[74, 76, 0.75],
		].flatMap(([x, y, scale]) => [
			wall(
				`M${x - 20 * scale} ${y}L${x - 14 * scale} ${y - 26 * scale}L${x + 14 * scale} ${y - 26 * scale}L${x + 20 * scale} ${y}Z`,
			),
			roof(oval(x, y - 26 * scale, 14 * scale, 6 * scale)),
		]),
		line("M34 62L62 32"),
		dark("M50 32L60 22L74 36L64 46Q62 36 50 32Z"),
	],
	/** A roof over a trunk that is being sawn into planks. */
	sawmill: [
		line("M14 90L14 52M86 90L86 52M30 90L36 74L42 90M62 90L68 74L74 90"),
		wall("M4 76L4 64L94 62L94 74Z"),
		wall(oval(5, 70, 4, 6)),
		line("M52 50L52 90M46 50L58 50M46 90L58 90"),
		roof("M4 52L20 28L80 28L96 52Z"),
		fine("M28 32L20 48M42 32L38 48M58 32L62 48M72 32L80 48M62 68L88 67"),
	],
	timberCart: [
		wall("M18 50L90 50L90 62L18 62Z"),
		wall(oval(18, 56, 5, 7)),
		wall("M8 62L84 62L84 75L8 75Z"),
		wall(oval(8, 68.5, 5, 7)),
		wall("M30 71a10 10 0 1 1 -0.1 0ZM68 71a10 10 0 1 1 -0.1 0Z"),
		line("M84 70L99 78"),
	],
} satisfies Record<string, Glyph>

export const WORKING_GLYPHS = { glyphs: GLYPHS }
