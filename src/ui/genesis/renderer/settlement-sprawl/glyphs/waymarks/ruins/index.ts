import { SHAPES } from "@/ui/genesis/renderer/settlement-icons/shapes"
import { PARTS } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/parts"
import type { Glyph } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/types"

const { arch, box } = SHAPES
const { wall, roof, line, fine, dark } = PARTS

/** What is left of places that people gave up. */
const GLYPHS = {
	/** A great hall open to the sky. */
	shell: [
		wall(
			"M8 90L8 34L15 30L19 40L27 36L30 52L41 55L46 47L55 58L64 54L68 30L76 18L81 27L90 24L92 90Z",
		),
		dark(
			[19, 34, 66, 80]
				.map((cx) => arch({ cx, base: 74, r: 4, h: 15 }))
				.join(""),
		),
		dark(arch({ cx: 50, base: 90, r: 8, h: 24 })),
		fine("M72 34L72 50M84 34L85 58M12 80L24 80M58 66L70 66M30 82L38 82"),
	],
	/** Columns of different heights, two of them still under their beam. */
	colonnade: [
		wall(box({ x: 6, top: 84, w: 88, base: 90 })),
		...[
			[12, 24],
			[32, 24],
		].map(([x, top]) => wall(box({ x, top, w: 10, base: 85 }))),
		wall("M8 25L9 15L44 15L47 20L43 25Z"),
		wall("M53 85L53 48L57 44L59 49L63 46L63 85Z"),
		wall("M74 85L74 66L79 63L84 68L84 85Z"),
		fine("M17 30L17 80M37 30L37 80M58 54L58 80M79 70L79 81"),
	],
	brokenArch: [
		wall("M12 90L12 40Q16 18 44 12L50 22L45 27Q30 30 30 48L30 90Z"),
		wall("M70 90L70 50L68 40L76 34L80 42L88 38L88 90Z"),
		line("M13 46L29 46M71 52L87 52M22 27L33 38"),
		wall("M40 90L43 80L55 79L59 90Z M57 90L60 84L68 85L69 90Z"),
		fine("M24 52L24 86M82 56L82 86"),
	],
	/** A stretch of city wall that is coming down. */
	brokenWall: [
		wall(
			"M6 90L6 58L14 56L17 64L26 62L28 50L40 52L44 66L52 70L56 90Z M66 90L68 72L76 66L80 74L94 70L94 90Z",
		),
		fine("M12 72L26 72M18 82L40 82M32 62L40 62M72 82L88 82"),
		wall("M55 90L59 83L65 84L66 90Z"),
	],
	rubble: [
		wall("M10 90L13 76L28 72L34 90Z"),
		wall("M56 90L58 78L72 74L88 80L90 90Z"),
		wall("M27 90L34 70L50 66L62 76L60 90Z"),
		wall("M36 69L40 58L52 60L53 67Z"),
		fine("M46 72L50 86M74 80L76 87M18 80L20 86"),
	],
	/** A stepped temple that has slumped on one side. */
	stepRuin: [
		wall("M4 90L12 70L88 70L97 90Z"),
		wall("M17 71L24 52L70 52L72 58L79 59L84 71Z"),
		wall("M29 53L35 36L45 36L48 30L53 40L60 42L64 53Z"),
		dark(box({ x: 38, top: 42, w: 9, base: 53 })),
		line("M44 90L46 71M58 90L55 71M45 82L57 82M46 76L56 76"),
		fine("M68 56L76 69M78 72L90 88M26 58L22 69M14 76L10 88"),
	],
	/** A house that has lost its roof. */
	hollow: [
		dark("M30 88L30 62L66 62L66 88Z"),
		wall("M12 90L12 52L26 32L34 43L33 62L44 66L51 60L58 70L66 66L66 90Z"),
		wall("M66 90L66 58L73 48L77 54L83 50L86 90Z"),
		dark(box({ x: 19, top: 64, w: 9, base: 76 })),
		dark(box({ x: 44, top: 74, w: 10, base: 90 })),
		fine("M72 62L73 86M35 80L41 80"),
	],
	/** A house whose roof has fallen in. */
	sagged: [
		wall("M16 90L16 58L84 58L84 90Z"),
		roof("M10 60L26 34L46 37L42 50L52 47L50 62Z"),
		roof("M60 61L68 48L74 52L78 40L90 60Z"),
		dark("M47 58L54 49L60 55L66 50L62 59Z"),
		line("M44 62L64 34M58 60L50 38"),
		dark(box({ x: 40, top: 70, w: 13, base: 90 })),
		line("M23 68L33 80M33 68L23 80"),
		fine("M70 66L72 86M18 40L22 52"),
	],
	chimney: [
		wall("M38 90L40 30L37 30L38 22L46 24L50 18L55 25L62 22L62 30L59 31L61 90Z"),
		dark(arch({ cx: 50, base: 90, r: 6, h: 17 })),
		wall("M14 90L16 78L30 76L34 90Z M66 90L69 82L84 80L86 90Z"),
		fine("M54 36L55 66M43 46L50 46M48 56L57 56"),
	],
	brokenFence: [
		line(
			"M10 90L10 66M30 90L33 68M52 90L46 72M74 90L74 66M92 90L90 70M10 72L32 74M10 82L28 83M34 75L58 88M74 72L91 75M74 82L90 83",
		),
	],
	/** A tree that has died where it stood. */
	snag: [
		wall("M44 90L46 56L44 40L50 22L53 40L52 56L57 90Z"),
		line(
			"M46 60L28 46L26 32M34 50L20 52M52 50L68 40L72 24M62 44L78 46M50 30L40 16",
		),
	],
} satisfies Record<string, Glyph>

export const RUIN_GLYPHS = { glyphs: GLYPHS }
