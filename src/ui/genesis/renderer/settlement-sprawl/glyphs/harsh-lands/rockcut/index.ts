import { SHAPES } from "@/ui/genesis/renderer/settlement-icons/shapes"
import { PARTS } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/parts"
import type { StyleGlyphs } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/types"

const { arch, box, taper } = SHAPES
const { wall, roof, line, fine } = PARTS

const DOORWAY = arch({ cx: 50, base: 92, r: 11, h: 30 })

/** Houses in cliffs and rock cones, and fronts carved with columns. */
export const ROCKCUT_GLYPHS: StyleGlyphs = {
	homes: {
		small: [
			roof("M6 90L10 62L20 48L34 46L46 34L68 38L80 54L90 62L94 90Z"),
			wall(box({ x: 32, top: 60, w: 36, base: 90 })),
			line(
				`${arch({ cx: 50, base: 90, r: 7, h: 20 })}M17 66L17 74M81 68L81 76M40 54L60 54`,
			),
			fine("M26 54L22 66M72 46L76 58"),
		],
		long: [
			roof("M3 90L6 66L16 54L40 56L54 46L78 50L92 62L97 90Z"),
			line(
				`${[22, 50, 78].map((cx) => arch({ cx, base: 90, r: 7, h: 19 })).join("")}M34 66L40 66M60 64L66 64`,
			),
			wall(
				[22, 50, 78].map((cx) => arch({ cx, base: 90, r: 7, h: 19 })).join(""),
			),
			fine("M14 60L10 72M84 58L89 70"),
		],
		tall: [
			wall("M22 90Q34 58 38 32L62 32Q66 58 78 90Z"),
			roof("M30 34Q34 10 50 8Q68 10 70 34Q50 40 30 34Z"),
			line(
				`${arch({ cx: 50, base: 90, r: 7, h: 20 })}M44 48L44 55M56 54L56 61`,
			),
			fine("M64 44Q66 62 72 82"),
		],
		row: [
			wall("M48 90Q56 62 60 44L78 44Q84 64 94 90Z"),
			roof("M54 46Q56 24 69 22Q84 24 84 46Q69 50 54 46Z"),
			wall("M6 90Q16 72 20 58L38 58Q44 72 54 90Z"),
			roof("M14 60Q16 40 29 38Q44 40 44 60Q29 64 14 60Z"),
			line(
				`${arch({ cx: 30, base: 90, r: 6, h: 16 })}${arch({ cx: 71, base: 90, r: 6, h: 18 })}M70 56L70 63`,
			),
		],
	},
	landmarks: {
		shrine: [
			roof("M4 90L8 48L22 28L40 22L54 10L74 18L88 40L96 90Z"),
			wall("M24 90L24 52L50 34L76 52L76 90Z"),
			line(
				`M22 54L78 54M33 54L33 90M67 54L67 90${arch({ cx: 50, base: 90, r: 8, h: 23 })}`,
			),
			fine("M16 46L12 62M30 30L26 40M82 46L86 64"),
		],
		temple: [
			roof("M2 90L4 36L14 14L32 8L52 3L74 8L90 20L98 90Z"),
			wall(box({ x: 18, top: 62, w: 64, base: 90 })),
			wall("M16 62L50 47L84 62Z"),
			wall(box({ x: 20, top: 30, w: 13, base: 52 })),
			wall(box({ x: 67, top: 30, w: 13, base: 52 })),
			wall(box({ x: 40, top: 28, w: 20, base: 50 })),
			roof("M36 29Q42 16 50 14Q58 16 64 29Z"),
			line(
				"M28 62L28 90M40 62L40 90M60 62L60 90M72 62L72 90M46 90L46 73L54 73L54 90M50 34L50 43",
			),
			fine("M10 36L8 60M90 36L92 60"),
		],
		palace: [
			roof("M2 90L4 44L14 26L30 24L42 10L66 12L78 26L92 34L98 90Z"),
			wall(box({ x: 12, top: 62, w: 76, base: 90 })),
			wall(box({ x: 22, top: 36, w: 56, base: 63 })),
			line(
				`${[24, 41, 59, 76].map((cx) => arch({ cx, base: 90, r: 5.5, h: 18 })).join("")}${[33, 50, 67].map((cx) => arch({ cx, base: 62, r: 5, h: 16 })).join("")}M22 41L78 41M12 67L88 67`,
			),
			fine("M10 44L8 58M90 42L92 58"),
		],
		tower: [
			roof("M14 90L18 74L32 68L70 70L84 76L88 90Z"),
			wall(
				"M34 82L37 28L37 16L42 16L42 22L47 22L47 28L53 28L53 22L58 22L58 16L63 16L63 28L66 82Z",
			),
			line("M36 36L64 36M36 44L65 44M45 82L45 64L55 64L55 82"),
			fine("M24 76L22 86M76 78L78 86"),
		],
	},
	ramparts: {
		turret: [
			roof("M14 92L20 64L34 56L68 58L80 66L86 92Z"),
			wall(taper({ x: 31, top: 34, w: 38, base: 78, inset: 2 })),
			line("M33 44L67 44M50 54L50 64"),
		],
		spire: [
			roof("M14 92L20 66L32 58L70 60L82 70L86 92Z"),
			wall(
				"M31 80L34 30L34 18L40 18L40 24L46 24L46 30L54 30L54 24L60 24L60 18L66 18L66 30L69 80Z",
			),
			line("M34 38L66 38M50 50L50 62"),
		],
		gate: [
			roof("M3 92L6 52L16 34L30 36L42 24L64 26L74 38L88 42L97 92Z"),
			wall("M30 92L30 52L50 38L70 52L70 92Z"),
			line(`M28 54L72 54${DOORWAY}`),
			fine("M14 50L11 68M84 52L88 70"),
		],
	},
	harbour: {
		// A trader of the desert coast, with a curled stern and one broad sail.
		ship: [
			line("M54 8L54 76"),
			roof("M30 20L80 14Q88 36 80 56L32 60Q38 40 30 20Z"),
			wall(
				"M8 44Q-2 42 2 54Q4 58 8 58Q10 74 28 76L72 76Q88 74 96 50Q98 92 68 92L32 92Q2 92 2 54Q2 34 14 38Z",
			),
			line("M12 82L86 82M22 70L10 97"),
			fine("M46 19Q53 38 47 58M63 17Q70 36 64 56"),
		],
		skiff: [
			line("M48 30L48 78"),
			roof("M30 36L68 32Q74 48 68 62L32 64Q36 50 30 36Z"),
			wall(
				"M10 62Q16 76 32 77L68 77Q84 76 92 60Q92 92 66 92L34 92Q10 92 10 62Z",
			),
		],
		beacon: [
			roof("M14 92L20 72L32 64L70 66L82 76L86 92Z"),
			wall(taper({ x: 35, top: 34, w: 30, base: 80, inset: 3 })),
			roof("M50 6Q63 22 57 34L43 34Q37 22 50 6Z"),
			line("M37 44L63 44M45 80L45 62L55 62L55 80"),
		],
	},
	// A stone carrier, with cut blocks and a column drum aboard.
	barge: [
		wall(
			"M20 74L20 60L38 60L38 74ZM38 74L38 60L56 60L56 74ZM29 60L29 47L47 47L47 60Z",
		),
		wall("M70 54a10 10 0 1 1 -0.1 0Z"),
		line("M70 60L70 68M10 40L4 92"),
		wall("M2 58L14 73L84 73L98 56L92 82Q88 92 74 92L24 92Q10 92 6 80Z"),
		line("M10 82L90 82"),
	],
}
