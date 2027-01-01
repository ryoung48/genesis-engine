import { SHAPES } from "@/ui/genesis/renderer/settlement-icons/shapes"
import type { TaperShape } from "@/ui/genesis/renderer/settlement-icons/shapes/types"
import type { StoreysParams } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/harsh-lands/towerhouse/types"
import { PARTS } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/parts"
import type { StyleGlyphs } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/types"

const { arch, box, dome, taper } = SHAPES
const { wall, roof, line, fine } = PARTS

/** A tall house whose walls lean in and whose corners stand up in horns. */
const horned = ({ x, top, w, base, inset }: TaperShape): string =>
	`M${x} ${base}L${x + inset} ${top - 6}L${x + inset + 6} ${top}L${x + w - inset - 6} ${top}L${x + w - inset} ${top - 6}L${x + w} ${base}Z`

/** Pairs of narrow windows, one pair to a storey. */
const storeys = ({ cx, apart, rows }: StoreysParams): string =>
	rows
		.map((y) =>
			[cx - apart, cx + apart].map((x) => `M${x} ${y}L${x} ${y + 6}`).join(""),
		)
		.join("")

/** Tall, narrow houses of mudbrick, packed together. */
export const TOWERHOUSE_GLYPHS: StyleGlyphs = {
	homes: {
		small: [
			wall(horned({ x: 27, top: 36, w: 46, base: 90, inset: 4 })),
			line(
				`M31 45L69 45${storeys({ cx: 50, apart: 9, rows: [52, 66] })}M45 90L45 78L55 78L55 90`,
			),
		],
		long: [
			wall(horned({ x: 44, top: 26, w: 44, base: 90, inset: 4 })),
			wall(horned({ x: 10, top: 48, w: 42, base: 90, inset: 3 })),
			line(
				`M48 35L84 35M13 57L49 57${storeys({ cx: 68, apart: 8, rows: [43, 57, 71] })}${storeys({ cx: 31, apart: 8, rows: [64] })}M26 90L26 78L36 78L36 90`,
			),
		],
		tall: [
			wall(horned({ x: 29, top: 12, w: 42, base: 90, inset: 5 })),
			line(
				`M34 21L66 21${storeys({ cx: 50, apart: 8, rows: [28, 41, 54, 67] })}M45 90L45 79L55 79L55 90`,
			),
		],
		row: [
			wall(horned({ x: 34, top: 16, w: 34, base: 86, inset: 3 })),
			wall(horned({ x: 62, top: 38, w: 32, base: 90, inset: 3 })),
			wall(horned({ x: 6, top: 44, w: 34, base: 90, inset: 3 })),
			line(
				`M37 25L65 25M65 47L91 47M9 53L37 53${storeys({ cx: 51, apart: 6, rows: [32, 46, 60] })}${storeys({ cx: 78, apart: 6, rows: [54, 68] })}${storeys({ cx: 23, apart: 6, rows: [60, 74] })}`,
			),
		],
	},
	landmarks: {
		shrine: [
			wall(taper({ x: 66, top: 16, w: 20, base: 90, inset: 4 })),
			roof(dome({ cx: 76, base: 17, r: 6, h: 9 })),
			roof(dome({ cx: 36, base: 60, r: 17, h: 18 })),
			wall(box({ x: 8, top: 58, w: 60, base: 90 })),
			line(
				`${[20, 37, 54].map((cx) => arch({ cx, base: 90, r: 5.5, h: 18 })).join("")}M69 34L83 34M68 50L84 50M76 22L76 28M76 8L76 3`,
			),
		],
		temple: [
			wall(taper({ x: 37, top: 12, w: 26, base: 64, inset: 4 })),
			roof(dome({ cx: 50, base: 13, r: 8, h: 9 })),
			roof(dome({ cx: 22, base: 58, r: 13, h: 16 })),
			roof(dome({ cx: 78, base: 58, r: 13, h: 16 })),
			wall(box({ x: 5, top: 56, w: 90, base: 90 })),
			line(
				`${[17, 33, 50, 67, 83].map((cx) => arch({ cx, base: 90, r: 5.5, h: 20 })).join("")}M40 28L60 28M39 42L61 42M50 18L50 23M50 4L50 1`,
			),
		],
		palace: [
			wall(horned({ x: 26, top: 16, w: 48, base: 60, inset: 2 })),
			wall(horned({ x: 14, top: 40, w: 72, base: 76, inset: 2 })),
			wall(taper({ x: 3, top: 32, w: 20, base: 90, inset: 3 })),
			wall(taper({ x: 77, top: 32, w: 20, base: 90, inset: 3 })),
			wall(box({ x: 20, top: 62, w: 60, base: 90 })),
			line(
				`${arch({ cx: 50, base: 90, r: 7, h: 19 })}M5 42L21 42M79 42L95 42M13 50L13 58M87 50L87 58M28 72L28 78M36 72L36 78M64 72L64 78M72 72L72 78M34 48L34 55M45 48L45 55M55 48L55 55M66 48L66 55M42 25L42 32M58 25L58 32`,
			),
		],
		tower: [
			wall(taper({ x: 32, top: 26, w: 36, base: 90, inset: 7 })),
			wall(box({ x: 43, top: 14, w: 14, base: 27 })),
			roof(dome({ cx: 50, base: 15, r: 8, h: 9 })),
			line(
				"M38 37L62 37M36 52L64 52M34 67L66 67M50 42L50 47M50 57L50 62M45 90L45 78L55 78L55 90M50 6L50 2",
			),
		],
	},
	ramparts: {
		turret: [
			wall(horned({ x: 26, top: 38, w: 48, base: 92, inset: 5 })),
			line("M31 48L69 48M50 58L50 68"),
		],
		spire: [
			wall(horned({ x: 29, top: 20, w: 42, base: 92, inset: 5 })),
			line(
				`M34 30L66 30${storeys({ cx: 50, apart: 7, rows: [38, 54] })}M31 72L69 72`,
			),
		],
		gate: [
			wall(box({ x: 26, top: 50, w: 48, base: 92 })),
			wall(horned({ x: 5, top: 30, w: 28, base: 92, inset: 4 })),
			wall(horned({ x: 67, top: 30, w: 28, base: 92, inset: 4 })),
			line(
				`${arch({ cx: 50, base: 92, r: 10, h: 28 })}M9 40L29 40M71 40L91 40M19 50L19 58M81 50L81 58`,
			),
		],
	},
	harbour: {
		// A dhow with a high square stern and one great slanting sail.
		ship: [
			line("M50 20L46 76M10 52L4 20"),
			roof("M20 62L80 2Q88 44 66 68Q46 56 20 62Z"),
			roof("M4 21L20 25L6 32Z"),
			wall("M2 52L26 52L28 72L70 74L98 52Q92 84 76 92L24 92Q8 84 2 52Z"),
			line("M5 62L27 62M16 80L86 78"),
			fine("M72 14Q74 42 58 62M56 28Q56 46 42 59"),
		],
		skiff: [
			line("M40 34L44 78"),
			roof("M20 66L70 24Q74 52 58 70Q40 62 20 66Z"),
			wall("M10 66L26 76L72 76L92 62Q86 86 72 92L28 92Q14 86 10 66Z"),
		],
		beacon: [
			wall(horned({ x: 30, top: 38, w: 40, base: 92, inset: 6 })),
			roof("M50 8Q62 22 56 36L44 36Q38 22 50 8Z"),
			line(
				`M36 48L64 48${storeys({ cx: 50, apart: 6, rows: [55] })}M44 92L44 74L56 74L56 92`,
			),
		],
	},
	// A low lateen boat with grain sacks.
	barge: [
		line("M40 30L44 74"),
		roof("M14 62L74 16Q76 46 58 66Q36 58 14 62Z"),
		roof("M62 76Q60 62 70 62Q80 62 78 76Z"),
		wall("M2 56L16 73L80 73L98 60Q92 92 72 92L26 92Q8 88 2 56Z"),
		line("M12 82L88 82"),
	],
}
