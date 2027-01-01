import { SHAPES } from "@/ui/genesis/renderer/settlement-icons/shapes"
import { PARTS } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/parts"
import type { StyleGlyphs } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/types"

const { box, cone, hip, taper } = SHAPES
const { wall, roof, line, fine } = PARTS

/** Fitted stone with leaning doorways under steep thatch, on terraces. */
export const ANDEAN_GLYPHS: StyleGlyphs = {
	homes: {
		small: [
			wall(taper({ x: 6, top: 78, w: 88, base: 90, inset: 3 })),
			wall("M24 79L26 50L50 24L74 50L76 79Z"),
			roof("M14 54L50 10L86 54L76 58L50 27L24 58Z"),
			line("M43 79L45 62L55 62L57 79"),
			fine(
				"M26 68L40 68M60 68L75 68M33 58L33 68M67 58L67 68M30 34L38 42M70 34L62 42",
			),
		],
		long: [
			wall(taper({ x: 6, top: 62, w: 88, base: 90, inset: 2 })),
			roof(hip({ cx: 50, base: 64, r: 47, h: 32, ridge: 39 })),
			line(
				"M16 90L18 74L26 74L28 90M44 90L46 74L54 74L56 90M72 90L74 74L82 74L84 90",
			),
			fine("M22 34L18 62M36 34L34 62M50 34L50 62M64 34L66 62M78 34L82 62"),
		],
		tall: [
			wall(taper({ x: 6, top: 76, w: 88, base: 90, inset: 3 })),
			wall(taper({ x: 15, top: 62, w: 70, base: 77, inset: 3 })),
			wall("M30 63L32 38L50 18L68 38L70 63Z"),
			roof("M22 42L50 6L78 42L69 46L50 21L31 46Z"),
			line("M44 63L46 48L54 48L56 63M42 63L40 90M58 63L60 90M41 76L59 76"),
		],
		row: [
			wall(taper({ x: 44, top: 66, w: 52, base: 90, inset: 2 })),
			wall("M52 67L54 46L71 28L88 46L90 67Z"),
			roof("M45 50L71 17L97 50L89 53L71 31L53 53Z"),
			wall(taper({ x: 4, top: 82, w: 56, base: 90, inset: 2 })),
			wall("M12 83L14 62L31 46L48 62L50 83Z"),
			roof("M5 66L31 34L57 66L49 69L31 48L13 69Z"),
			line("M26 83L28 70L35 70L37 83M66 67L68 54L75 54L77 67M66 78L92 78"),
		],
	},
	landmarks: {
		shrine: [
			wall(taper({ x: 4, top: 78, w: 92, base: 90, inset: 3 })),
			wall("M18 79L24 48Q50 40 76 48L82 79Z"),
			roof(cone({ cx: 50, base: 52, r: 35, h: 42 })),
			line(
				"M44 79L46 62L54 62L56 79M29 70L30 61L36 61L37 70M63 70L64 61L70 61L71 70",
			),
			fine("M46 18L32 48M50 16L50 50M54 18L68 48"),
		],
		temple: [
			wall(taper({ x: 2, top: 76, w: 96, base: 90, inset: 3 })),
			wall(taper({ x: 12, top: 62, w: 76, base: 77, inset: 3 })),
			wall(taper({ x: 21, top: 48, w: 58, base: 63, inset: 3 })),
			wall(taper({ x: 28, top: 30, w: 44, base: 49, inset: 2 })),
			roof("M50 2a11 11 0 1 1 -0.1 0Z"),
			line(
				"M50 24L50 30M43 49L45 37L55 37L57 49M43 49L39 90M57 49L61 90M42 62L58 62M41 76L59 76M35 13L30 13M65 13L70 13",
			),
			fine(
				"M28 55L36 55M64 55L72 55M18 69L32 69M68 69L82 69M10 83L30 83M70 83L90 83",
			),
		],
		palace: [
			wall("M8 62L10 38L26 20L42 38L44 62Z"),
			roof("M2 42L26 9L50 42L42 46L26 23L10 46Z"),
			wall("M56 62L58 38L74 20L90 38L92 62Z"),
			roof("M50 42L74 9L98 42L90 46L74 23L58 46Z"),
			wall(taper({ x: 2, top: 58, w: 96, base: 90, inset: 3 })),
			line(
				"M38 90L42 64L58 64L62 90M44 90L46 71L54 71L56 90M22 56L23 46L29 46L30 56M70 56L71 46L77 46L78 56",
			),
			fine(
				"M6 70L40 70M60 70L94 70M4 80L38 80M62 80L96 80M18 60L18 70M28 70L28 80M14 80L14 88M80 60L80 70M70 70L70 80M86 80L86 88",
			),
		],
		tower: [
			wall("M34 90L28 30L72 30L66 90Z"),
			wall("M26 30Q28 12 50 10Q72 12 74 30Z"),
			line("M29 38L71 38M45 90L46 78L54 78L55 90"),
			fine(
				"M30 52L70 52M32 66L68 66M44 38L44 52M58 38L58 52M50 52L50 66M38 52L38 66M62 52L62 66",
			),
		],
	},
	ramparts: {
		turret: [
			wall(taper({ x: 20, top: 40, w: 60, base: 92, inset: 7 })),
			line("M24 58L76 58M22 75L78 75M44 40L44 58M58 58L58 75M38 75L38 92"),
		],
		spire: [
			wall(taper({ x: 20, top: 58, w: 60, base: 92, inset: 4 })),
			wall("M30 59L32 38L50 22L68 38L70 59Z"),
			roof("M20 43L50 8L80 43L70 47L50 23L30 47Z"),
			line("M44 59L46 47L54 47L56 59M22 75L78 75"),
		],
		gate: [
			wall(taper({ x: 4, top: 40, w: 92, base: 92, inset: 5 })),
			line(
				"M34 92L39 52L61 52L66 92M42 92L45 60L55 60L58 92M8 58L37 58M63 58L92 58M6 75L36 75M64 75L94 75M22 40L22 58M28 58L28 75M78 40L78 58M72 58L72 75",
			),
		],
	},
	harbour: {
		// A raft of great logs, with a hut and one square sail.
		ship: [
			line("M44 8L60 76M76 8L60 76"),
			roof("M34 16L86 16L82 54L38 54Z"),
			wall(box({ x: 14, top: 62, w: 26, base: 78 })),
			roof(hip({ cx: 27, base: 64, r: 20, h: 16, ridge: 10 })),
			wall("M2 76L94 76L99 84L94 92L8 92L2 84Z"),
			line("M4 84L97 84M88 62L88 97"),
			fine("M52 17L52 53M68 17L68 53"),
		],
		// A reed float with an upturned prow, ridden by one.
		skiff: [
			wall("M12 78L62 76Q80 72 92 36Q98 84 66 92L16 92Z"),
			line("M26 77L26 92M42 76L42 92M58 76L60 92M73 70L82 82M34 54L50 72"),
		],
		beacon: [
			wall(taper({ x: 16, top: 78, w: 68, base: 92, inset: 4 })),
			wall("M36 79L32 38L68 38L64 79Z"),
			roof("M50 8Q64 24 58 38L42 38Q36 24 50 8Z"),
			line("M33 48L67 48M34 62L66 62M50 48L50 62"),
		],
	},
	// A reed raft with curled ends and a stack of woven bales.
	barge: [
		roof(
			"M28 76L28 62L46 62L46 76ZM46 76L46 62L64 62L64 76ZM37 62L37 49L55 49L55 62Z",
		),
		line("M28 69L64 69M76 44L84 92"),
		wall(
			"M8 42Q0 44 2 62Q6 92 30 92L70 92Q94 92 98 62Q100 44 92 42Q90 75 70 76L30 76Q10 75 8 42Z",
		),
		line("M24 77L20 90M40 77L40 92M60 77L60 92M76 77L80 90"),
	],
}
