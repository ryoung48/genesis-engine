import { ICON_PARTS } from "@/ui/genesis/renderer/settlement-icons/architecture/parts"
import type {
	Architecture,
	HarshStyle,
} from "@/ui/genesis/renderer/settlement-icons/architecture/types"
import { SHAPES } from "@/ui/genesis/renderer/settlement-icons/shapes"

const { arch, box, cone, dome, hip, taper } = SHAPES
const { body, roof, door, line } = ICON_PARTS

/** Marks of the peoples of canyons, deserts, high mountains and ice. */
const ARCHITECTURE: Record<HarshStyle, Architecture> = {
	pueblo: {
		town: [
			body(box({ x: 44, top: 20, w: 24, base: 42 })),
			body(box({ x: 30, top: 40, w: 46, base: 62 })),
			body(box({ x: 14, top: 60, w: 72, base: 82 })),
			line(
				"M24 82 L34 46 M34 82 L44 46 M27 71 L37 71 M30 60 L40 60 M33 51 L43 51",
			),
			door(box({ x: 58, top: 68, w: 9, base: 82 })),
			door(box({ x: 58, top: 47, w: 6, base: 54 })),
		],
		capital: [
			body(box({ x: 40, top: 10, w: 22, base: 30 })),
			body(box({ x: 29, top: 28, w: 44, base: 48 })),
			body(box({ x: 18, top: 46, w: 64, base: 66 })),
			body(box({ x: 7, top: 64, w: 86, base: 83 })),
			line(
				"M18 83 L27 51 M28 83 L37 51 M21 73 L31 73 M24 62 L34 62 M64 64 L68 33 M73 64 L77 33 M65 54 L75 54 M67 43 L76 43",
			),
			door(box({ x: 45, top: 69, w: 9, base: 83 })),
			door(box({ x: 47, top: 52, w: 6, base: 59 })),
			door(box({ x: 47, top: 34, w: 6, base: 41 })),
		],
		wall: [
			body(box({ x: 16, top: 68, w: 68, base: 84 })),
			body(taper({ x: 8, top: 54, w: 19, base: 84, inset: 2 })),
			body(taper({ x: 73, top: 54, w: 19, base: 84, inset: 2 })),
		],
	},
	rockcut: {
		town: [
			roof("M8 82 L14 54 L26 36 L42 30 L56 14 L74 22 L84 44 L93 82 Z"),
			body("M32 82 L32 54 L50 40 L68 54 L68 82 Z"),
			line("M30 56 L70 56 M40 56 L40 82 M60 56 L60 82"),
			door(arch({ cx: 50, base: 82, r: 5, h: 15 })),
			door(arch({ cx: 22, base: 74, r: 3.5, h: 10 })),
			door(arch({ cx: 78, base: 66, r: 3.5, h: 10 })),
		],
		capital: [
			roof("M5 83 L8 42 L20 22 L36 16 L52 4 L72 10 L88 30 L95 83 Z"),
			body(box({ x: 22, top: 56, w: 56, base: 83 })),
			body("M19 57 L50 43 L81 57 Z"),
			body(box({ x: 40, top: 28, w: 20, base: 46 })),
			roof(cone({ cx: 50, base: 29, r: 14, h: 14 })),
			line("M32 57 L32 83 M42 57 L42 83 M58 57 L58 83 M68 57 L68 83"),
			door(box({ x: 46, top: 66, w: 8, base: 83 })),
		],
		wall: [
			roof("M6 84 L10 66 L22 60 L34 64 L66 64 L80 60 L90 66 L94 84 Z"),
			body("M38 84 L38 64 L50 55 L62 64 L62 84 Z"),
			door(arch({ cx: 50, base: 84, r: 5, h: 14 })),
		],
	},
	towerhouse: {
		town: [
			body("M34 76 L37 12 L43 17 L57 17 L63 12 L66 76 Z"),
			body("M10 82 L13 34 L19 39 L31 39 L37 34 L40 82 Z"),
			body("M58 82 L61 28 L67 33 L81 33 L87 28 L90 82 Z"),
			line(
				"M37 26 L63 26 M13 47 L37 47 M61 42 L87 42 M45 32 L45 39 M55 32 L55 39 M21 54 L21 61 M29 54 L29 61 M69 49 L69 56 M79 49 L79 56",
			),
			door(box({ x: 21, top: 71, w: 8, base: 82 })),
			door(box({ x: 70, top: 71, w: 8, base: 82 })),
		],
		capital: [
			body("M29 60 L32 10 L39 16 L61 16 L68 10 L71 60 Z"),
			body(taper({ x: 6, top: 30, w: 24, base: 83, inset: 4 })),
			body(taper({ x: 70, top: 30, w: 24, base: 83, inset: 4 })),
			body("M22 83 L24 46 L31 51 L69 51 L76 46 L78 83 Z"),
			line(
				"M32 25 L68 25 M9 41 L27 41 M73 41 L91 41 M42 32 L42 40 M50 32 L50 40 M58 32 L58 40 M18 50 L18 58 M82 50 L82 58 M35 59 L35 66 M65 59 L65 66",
			),
			door(arch({ cx: 50, base: 83, r: 6, h: 18 })),
		],
		wall: [
			body(box({ x: 18, top: 67, w: 64, base: 84 })),
			body("M8 84 L10 50 L15 54 L22 54 L27 50 L29 84 Z"),
			body("M71 84 L73 50 L78 54 L85 54 L90 50 L92 84 Z"),
		],
	},
	andean: {
		town: [
			body(taper({ x: 26, top: 50, w: 50, base: 68, inset: 3 })),
			body("M36 52 L38 34 L51 20 L64 34 L66 52 Z"),
			roof("M28 40 L51 9 L74 40 L66 43 L51 24 L36 43 Z"),
			body(taper({ x: 6, top: 74, w: 88, base: 84, inset: 3 })),
			body("M12 75 L14 58 L27 46 L40 58 L42 75 Z"),
			roof("M5 62 L27 34 L49 62 L41 65 L27 48 L13 65 Z"),
			body("M58 75 L60 58 L73 46 L86 58 L88 75 Z"),
			roof("M51 62 L73 34 L95 62 L87 65 L73 48 L59 65 Z"),
			door(taper({ x: 22, top: 62, w: 10, base: 75, inset: 2 })),
			door(taper({ x: 68, top: 62, w: 10, base: 75, inset: 2 })),
		],
		capital: [
			body(taper({ x: 5, top: 69, w: 90, base: 83, inset: 4 })),
			body(taper({ x: 15, top: 55, w: 70, base: 70, inset: 4 })),
			body(taper({ x: 25, top: 41, w: 50, base: 56, inset: 3 })),
			body(box({ x: 33, top: 28, w: 34, base: 42 })),
			roof(hip({ cx: 50, base: 29, r: 24, h: 21, ridge: 15 })),
			door(taper({ x: 45, top: 31, w: 10, base: 42, inset: 2 })),
			line(
				"M43 42 L40 83 M57 42 L60 83 M42 56 L58 56 M41 70 L59 70 M22 55 L22 69 M78 55 L78 69 M14 69 L14 82 M28 69 L28 82 M72 69 L72 82 M86 69 L86 82",
			),
		],
		wall: [
			body(taper({ x: 8, top: 63, w: 84, base: 84, inset: 4 })),
			line(
				"M10 73 L40 73 M60 73 L90 73 M22 64 L22 73 M30 73 L30 84 M78 64 L78 73 M70 73 L70 84",
			),
			door(taper({ x: 42, top: 68, w: 16, base: 84, inset: 3 })),
		],
	},
	arctic: {
		town: [
			body(dome({ cx: 56, base: 66, r: 26, h: 38 })),
			line("M31 54 Q56 59 81 54 M38 41 Q56 45 74 41 M56 43 L56 56"),
			body(dome({ cx: 30, base: 82, r: 24, h: 34 })),
			line("M8 69 Q30 74 52 69 M30 60 L30 71"),
			body(dome({ cx: 72, base: 82, r: 19, h: 27 })),
			door(dome({ cx: 30, base: 82, r: 7, h: 10 })),
			door(dome({ cx: 72, base: 82, r: 6, h: 9 })),
		],
		capital: [
			line("M50 22 L50 4"),
			roof("M50 5 L66 10 L50 16 Z"),
			body(dome({ cx: 50, base: 76, r: 34, h: 56 })),
			line(
				"M19 54 Q50 61 81 54 M28 36 Q50 41 72 36 M41 24 L40 39 M60 24 L61 39 M50 40 L50 57",
			),
			body(dome({ cx: 20, base: 83, r: 16, h: 24 })),
			body(dome({ cx: 80, base: 83, r: 16, h: 24 })),
			body(dome({ cx: 50, base: 83, r: 15, h: 24 })),
			door(dome({ cx: 50, base: 83, r: 8, h: 14 })),
		],
		wall: [
			body(box({ x: 20, top: 68, w: 60, base: 84 })),
			line("M26 76 L42 76 M58 76 L74 76"),
			body(dome({ cx: 18, base: 84, r: 10, h: 26 })),
			body(dome({ cx: 82, base: 84, r: 10, h: 26 })),
			line("M9 72 L27 72 M73 72 L91 72"),
		],
	},
}

export const HARSH_LANDS = { architecture: ARCHITECTURE }
