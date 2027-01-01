import { SHAPES } from "@/ui/genesis/renderer/settlement-icons/shapes"
import { PARTS } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/parts"
import type { StyleGlyphs } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/types"

const { box, dome } = SHAPES
const { wall, roof, line, fine } = PARTS

/** Two whale jaws set up as an arch. */
const JAWS =
	"M12 90Q0 34 46 10L50 16Q14 40 22 90ZM88 90Q100 34 54 10L50 16Q86 40 78 90Z"

/** Houses of snow blocks and of turf, with whalebone for timber. */
export const ARCTIC_GLYPHS: StyleGlyphs = {
	homes: {
		small: [
			wall(dome({ cx: 42, base: 90, r: 36, h: 46 })),
			line(
				"M8 72Q42 78 76 72M16 57Q42 62 68 57M30 46L28 59M54 46L56 59M42 60L42 75M22 59L19 73",
			),
			wall(dome({ cx: 76, base: 90, r: 18, h: 26 })),
			roof(dome({ cx: 78, base: 90, r: 9, h: 15 })),
		],
		long: [
			roof("M3 90Q8 56 34 52L66 52Q92 56 97 90Z"),
			wall(box({ x: 36, top: 62, w: 28, base: 90 })),
			line("M30 92Q26 52 50 48Q74 52 70 92M45 90L45 73L55 73L55 90"),
			fine("M14 72L18 66M20 82L24 76M80 66L84 72M77 76L81 82M28 60L32 56"),
		],
		tall: [
			line("M30 58L26 90M70 58L74 90M29 76L72 76M50 58L50 90"),
			wall(box({ x: 24, top: 38, w: 52, base: 60 })),
			roof("M16 40Q22 16 50 14Q78 16 84 40Z"),
			line("M44 60L44 47L56 47L56 60M62 90L68 60"),
			fine("M30 30L34 24M48 24L52 20M64 24L69 31"),
		],
		row: [
			wall(dome({ cx: 68, base: 80, r: 27, h: 40 })),
			line("M43 66Q68 71 93 66M50 53Q68 57 86 53M68 55L68 69"),
			wall(dome({ cx: 30, base: 90, r: 26, h: 36 })),
			line("M6 76Q30 81 54 76M13 64Q30 68 47 64M30 66L30 78"),
			roof(dome({ cx: 30, base: 90, r: 8, h: 11 })),
		],
	},
	landmarks: {
		shrine: [
			roof("M22 90Q24 52 50 50Q76 52 78 90Z"),
			wall(box({ x: 41, top: 68, w: 18, base: 90 })),
			wall(JAWS),
			fine("M33 68L37 63M63 63L67 68"),
		],
		temple: [
			roof("M4 90Q8 40 50 36Q92 40 96 90Z"),
			line(
				"M22 90Q20 56 34 34M78 90Q80 56 66 34M50 36L50 10M34 34L28 18M66 34L72 18M10 72Q50 60 90 72",
			),
			wall(box({ x: 35, top: 64, w: 30, base: 90 })),
			line("M44 90L44 74L56 74L56 90"),
			roof("M50 10L68 16L50 23Z"),
		],
		palace: [
			wall(dome({ cx: 50, base: 82, r: 33, h: 64 })),
			line(
				"M20 56Q50 64 80 56M28 38Q50 44 72 38M40 22L38 41M60 22L62 41M50 43L50 60M50 18L50 4",
			),
			roof("M50 4L66 9L50 15Z"),
			wall(dome({ cx: 21, base: 90, r: 19, h: 32 })),
			wall(dome({ cx: 79, base: 90, r: 19, h: 32 })),
			line("M5 76Q21 80 37 76M63 76Q79 80 95 76"),
			wall(dome({ cx: 50, base: 90, r: 16, h: 27 })),
			roof(dome({ cx: 50, base: 90, r: 8, h: 15 })),
		],
		tower: [
			wall("M28 90L30 62L44 60L44 90ZM56 90L56 60L70 62L72 90Z"),
			wall("M26 62L28 48L74 48L75 62Z"),
			wall("M10 48L12 36L88 34L90 47Z"),
			wall("M36 35L38 24L62 24L64 35Z"),
			wall("M40 24Q38 8 50 8Q62 8 60 24Z"),
		],
	},
	ramparts: {
		turret: [
			wall("M26 92L28 54Q32 32 50 32Q68 32 72 54L74 92Z"),
			line(
				"M28 54Q50 60 72 54M27 73Q50 79 73 73M50 36L50 56M40 58L40 75M60 58L60 75",
			),
		],
		spire: [
			line("M36 56L32 92M64 56L68 92M34 74L66 74"),
			wall(box({ x: 30, top: 40, w: 40, base: 58 })),
			roof("M22 42Q28 18 50 16Q72 18 78 42Z"),
			line("M46 58L46 48L54 48L54 58"),
		],
		gate: [
			wall("M3 92L5 60Q8 46 18 46Q28 46 31 60L33 92Z"),
			wall("M67 92L69 60Q72 46 82 46Q92 46 95 60L97 92Z"),
			line("M5 68Q18 73 31 68M69 68Q82 73 95 68"),
			wall(
				"M30 92Q18 44 47 22L50 28Q30 50 39 92ZM70 92Q82 44 53 22L50 28Q70 50 61 92Z",
			),
		],
	},
	harbour: {
		// An open skin boat, with a sail of sewn hides.
		ship: [
			line("M44 8L44 76"),
			roof("M24 16L68 16L72 56L22 56Z"),
			line("M24 36L70 36M46 16L47 56"),
			wall("M2 52L16 70L80 70L98 50L90 78Q84 92 72 92L26 92Q14 92 10 78Z"),
			line("M26 70L30 92M44 70L46 92M62 70L60 92M78 70L74 92M10 80L90 80"),
		],
		skiff: [
			wall("M2 74Q26 72 38 74L62 74Q76 72 98 72Q80 92 50 92Q20 92 2 74Z"),
			roof("M38 76Q50 66 62 76Q50 82 38 76Z"),
			line("M22 92L78 54"),
			roof("M72 54L86 44L88 50L78 60ZM28 92L14 99L12 94L22 86Z"),
		],
		beacon: [
			wall("M20 92L24 74L76 74L80 92Z"),
			wall("M28 75L31 56L69 56L72 75Z"),
			wall("M35 57L37 40L63 40L65 57Z"),
			roof("M50 8Q64 26 57 40L43 40Q36 26 50 8Z"),
			line("M50 74L50 92M42 57L42 75M58 57L58 75"),
		],
	},
	// A wide skin boat with bundled furs and a sledge.
	barge: [
		roof("M20 76Q18 58 32 58Q46 58 44 76Z"),
		line("M26 66L40 66M52 74L58 52M66 74L72 52M50 62L82 62M48 72L80 72"),
		wall("M0 58L14 74L86 74L100 56L92 82Q86 92 74 92L26 92Q12 92 8 82Z"),
		line("M28 74L31 92M50 74L50 92M72 74L69 92"),
	],
}
