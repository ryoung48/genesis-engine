import { SHAPES } from "@/ui/genesis/renderer/settlement-icons/shapes"
import { PARTS } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/parts"
import type { StyleGlyphs } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/types"

const { box, taper } = SHAPES
const { wall, roof, line, fine } = PARTS

/** Stacked flat-roofed blocks with ladders, round kivas and towns under cliffs. */
export const PUEBLO_GLYPHS: StyleGlyphs = {
	homes: {
		small: [
			wall(box({ x: 38, top: 40, w: 46, base: 64 })),
			wall(box({ x: 12, top: 62, w: 76, base: 90 })),
			line(
				"M20 90L30 48M32 90L42 48M23 79L35 79M26 67L38 67M29 55L41 55M60 90L60 75L72 75L72 90M58 50L66 50",
			),
		],
		long: [
			wall(box({ x: 52, top: 42, w: 34, base: 66 })),
			wall(box({ x: 5, top: 64, w: 90, base: 90 })),
			line(
				"M34 90L44 50M46 90L56 50M37 78L49 78M40 66L52 66M43 55L55 55M66 51L74 51M14 90L14 77L24 77L24 90M64 76L71 76M80 76L87 76",
			),
		],
		tall: [
			wall(box({ x: 42, top: 14, w: 26, base: 40 })),
			wall(box({ x: 30, top: 38, w: 46, base: 64 })),
			wall(box({ x: 18, top: 62, w: 66, base: 90 })),
			line(
				"M26 90L34 48M36 90L44 48M29 77L39 77M32 64L42 64M51 24L58 24M58 48L66 48M58 90L58 76L69 76L69 90",
			),
		],
		row: [
			wall(box({ x: 10, top: 46, w: 34, base: 70 })),
			wall(box({ x: 58, top: 30, w: 30, base: 56 })),
			wall(box({ x: 44, top: 54, w: 50, base: 76 })),
			wall(box({ x: 5, top: 68, w: 62, base: 90 })),
			line(
				"M34 90L42 56M44 90L52 56M37 80L47 80M39 69L49 69M14 90L14 78L23 78L23 90M20 55L27 55M70 40L77 40M74 63L82 63",
			),
		],
	},
	landmarks: {
		shrine: [
			wall("M10 90L12 66Q50 50 88 66L90 90Z"),
			roof("M34 65Q50 58 66 65Q50 72 34 65Z"),
			line(
				"M44 66L36 22M58 66L50 22M42 54L55 54M40 43L53 43M38 32L51 32M12 78Q50 88 89 78",
			),
			fine("M26 68L26 80M74 68L74 80M36 83L36 90M62 83L62 90"),
		],
		temple: [
			roof("M2 90L4 38Q16 10 50 8Q86 8 96 36L98 90Z"),
			wall("M12 90Q8 30 50 28Q92 30 88 90Z"),
			wall(box({ x: 22, top: 50, w: 18, base: 76 })),
			wall(box({ x: 62, top: 54, w: 17, base: 76 })),
			wall(taper({ x: 42, top: 36, w: 18, base: 76, inset: 2 })),
			wall(box({ x: 15, top: 68, w: 70, base: 90 })),
			line(
				"M50 44L50 51M31 57L31 62M70 61L70 65M26 90L26 78L34 78L34 90M66 90L66 78L74 78L74 90M44 78L56 78",
			),
			fine("M14 30L10 50M26 16L22 24M74 16L79 25M87 30L91 52"),
		],
		palace: [
			wall(box({ x: 38, top: 12, w: 22, base: 32 })),
			wall(box({ x: 27, top: 30, w: 46, base: 52 })),
			wall(box({ x: 15, top: 50, w: 68, base: 72 })),
			wall(box({ x: 4, top: 70, w: 92, base: 90 })),
			line(
				"M20 90L29 56M29 90L38 56M23 79L32 79M26 67L35 67M62 70L66 37M71 70L75 37M63 60L72 60M65 48L74 48M45 20L52 20M36 39L43 39M50 39L57 39M46 60L53 60M44 90L44 78L54 78L54 90M68 79L75 79M82 79L89 79",
			),
		],
		tower: [
			wall("M32 90L36 22Q50 14 64 22L68 90Z"),
			line(
				"M36 27Q50 34 64 27M45 90L45 75L55 75L55 90M50 42L50 50M42 58L42 64M58 58L58 64",
			),
			fine("M35 70L43 70M57 70L66 70M34 82L42 82M58 82L67 82"),
		],
	},
	ramparts: {
		turret: [
			wall("M26 92L31 36Q50 28 69 36L74 92Z"),
			line("M31 41Q50 48 69 41M50 58L50 68"),
		],
		spire: [
			wall(box({ x: 34, top: 20, w: 32, base: 50 })),
			wall(taper({ x: 24, top: 46, w: 52, base: 92, inset: 2 })),
			line("M50 30L50 38M34 92L40 54M46 92L52 54M36 80L48 80M38 67L50 67"),
		],
		gate: [
			wall(box({ x: 30, top: 48, w: 40, base: 92 })),
			wall(box({ x: 6, top: 54, w: 28, base: 92 })),
			wall(box({ x: 12, top: 36, w: 20, base: 55 })),
			wall(box({ x: 66, top: 54, w: 28, base: 92 })),
			wall(box({ x: 68, top: 36, w: 20, base: 55 })),
			line(
				"M43 92L43 78L39 78L39 62L61 62L61 78L57 78L57 92M22 43L22 48M78 43L78 48",
			),
		],
	},
	harbour: {
		// A plank canoe with forked ends, under a woven sail.
		ship: [
			line("M46 10L46 78"),
			roof("M26 16L70 16L74 56L24 56Z"),
			line("M26 40L36 40L36 32L46 32L46 40L56 40L56 32L64 32L64 40L72 40"),
			wall(
				"M2 46L14 58Q20 74 34 76L66 76Q80 74 86 58L98 46L95 66Q88 92 66 92L34 92Q12 92 5 66Z",
			),
			line("M16 82Q50 88 84 82"),
		],
		skiff: [
			wall(
				"M6 56L17 66Q24 78 36 78L64 78Q76 78 83 66L94 56L90 74Q84 92 64 92L36 92Q16 92 10 74Z",
			),
			line("M40 60L28 94M62 60L74 94"),
		],
		beacon: [
			wall(box({ x: 22, top: 66, w: 56, base: 92 })),
			wall(box({ x: 34, top: 36, w: 32, base: 67 })),
			roof("M50 8Q63 24 57 36L43 36Q37 24 50 8Z"),
			line("M26 92L36 54M36 92L46 54M29 80L39 80M33 67L43 67M56 46L56 53"),
		],
	},
	// A reed-bundle boat laden with painted jars.
	barge: [
		roof(
			"M26 76Q16 58 26 54L38 54Q48 58 38 76ZM52 76Q42 58 52 54L64 54Q74 58 64 76Z",
		),
		line("M23 64L29 60L35 64L41 60M49 64L55 60L61 64L67 60M84 40L76 92"),
		wall("M0 56Q14 74 30 75L70 75Q86 74 100 56Q96 92 72 92L28 92Q4 92 0 56Z"),
		line("M24 76L22 91M42 76L42 91M58 76L58 91M76 76L78 91"),
	],
}
