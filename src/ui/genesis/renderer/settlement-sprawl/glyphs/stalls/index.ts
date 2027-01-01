import { SHAPES } from "@/ui/genesis/renderer/settlement-icons/shapes"
import { PARTS } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/parts"
import type { SharedGlyph } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/stalls/types"
import type { Glyph } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/types"
import type { StallKind } from "@/ui/genesis/renderer/settlement-sprawl/layout/types"
import type { SettlementStyle } from "@/ui/genesis/shared/settlement-styles/types"

const { box, dome } = SHAPES
const { wall, roof, line, oval } = PARTS

/** A trestle under a striped awning. */
const AWNING: Glyph = [
	wall("M20 90L20 74L80 74L80 90Z"),
	line("M18 58L18 90M82 58L82 90"),
	roof("M10 60L24 36L76 36L90 60Z"),
	line("M36 37L29 59M50 37L50 59M64 37L71 59"),
]
/** A low table beneath a broad umbrella. */
const PARASOL: Glyph = [
	line("M50 46L50 90"),
	wall(box({ x: 18, top: 74, w: 64, base: 86 })),
	line("M24 86L24 92M76 86L76 92"),
	roof("M6 54Q20 26 50 20Q80 26 94 54Q50 44 6 54Z"),
	line("M50 20L36 48M50 20L64 48M50 20L50 12"),
]
/** A cloth slung from tall poles over a mat of goods. */
const SLUNG_CLOTH: Glyph = [
	line("M16 42L16 90M84 30L84 90"),
	wall(dome({ cx: 40, base: 90, r: 14, h: 18 })),
	wall(dome({ cx: 64, base: 90, r: 11, h: 14 })),
	roof("M8 46Q50 52 92 28L92 42Q50 66 8 60Z"),
]
/** Goods heaped on a woven mat, with no roof at all. */
const GROUND_MAT: Glyph = [
	wall("M4 90L20 58L80 58L96 90Z"),
	roof(dome({ cx: 36, base: 74, r: 11, h: 15 })),
	roof(dome({ cx: 64, base: 74, r: 11, h: 15 })),
	roof(dome({ cx: 50, base: 87, r: 12, h: 15 })),
]

/** Casks and a crate. */
const CASKS: Glyph = [
	wall(box({ x: 52, top: 58, w: 34, base: 88 })),
	line("M52 58L86 88M86 58L52 88"),
	wall("M14 62Q8 76 14 90L42 90Q48 76 42 62Z"),
	wall(oval(28, 62, 14, 5)),
	line("M11 76L45 76"),
]
/** Tall jars, one on its side. */
const JARS: Glyph = [
	wall("M20 50L36 50L34 58Q46 72 34 90L22 90Q10 72 22 58Z"),
	wall("M50 58L64 58L62 65Q72 76 63 90L51 90Q42 76 52 65Z"),
	wall(oval(82, 82, 12, 9)),
	line("M18 50L38 50M48 58L66 58"),
]
/** Heaped baskets. */
const BASKETS: Glyph = [
	...[
		[28, 74],
		[72, 74],
		[50, 90],
	].flatMap(([cx, base]) => [
		roof(dome({ cx, base: base - 13, r: 17, h: 12 })),
		wall(
			`M${cx - 19} ${base - 14}L${cx + 19} ${base - 14}L${cx + 13} ${base}L${cx - 13} ${base}Z`,
		),
	]),
]

const inStyles = ({ glyph, styles }: SharedGlyph) =>
	Object.fromEntries(styles.map((style) => [style, glyph]))

/** What traders set out in the open in each style; the rest use the gabled towns' stalls. */
const STYLES: Record<
	StallKind,
	Partial<Record<SettlementStyle, Glyph>> & { gabled: Glyph }
> = {
	stall: {
		gabled: AWNING,
		...inStyles({
			glyph: PARASOL,
			styles: ["pagoda", "japanese", "stilted", "indic"],
		}),
		...inStyles({
			glyph: SLUNG_CLOTH,
			styles: [
				"pueblo",
				"domed",
				"towerhouse",
				"mudbrick",
				"yurt",
				"tibetan",
				"andean",
			],
		}),
		...inStyles({
			glyph: GROUND_MAT,
			styles: ["thatched", "polynesian", "lodge", "pyramid"],
		}),
	},
	wares: {
		gabled: CASKS,
		...inStyles({
			glyph: JARS,
			styles: [
				"mediterranean",
				"domed",
				"towerhouse",
				"mudbrick",
				"indic",
				"pueblo",
				"andean",
			],
		}),
		...inStyles({
			glyph: BASKETS,
			styles: [
				"thatched",
				"polynesian",
				"lodge",
				"pyramid",
				"pagoda",
				"japanese",
				"stilted",
				"yurt",
				"tibetan",
				"arctic",
			],
		}),
	},
}

export const STALL_GLYPHS = { styles: STYLES }
