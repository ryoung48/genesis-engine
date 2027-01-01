import { SHAPES } from "@/ui/genesis/renderer/settlement-icons/shapes"
import { PARTS } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/parts"
import type { Glyph } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/types"
import type { SettlementStyle } from "@/ui/genesis/shared/settlement-styles/types"

const { arch, box, cone, dome, eaves, hip, saddle, taper } = SHAPES
const { wall, roof, line, fine, oval } = PARTS

const posts = (xs: number[], top: number, base: number): string =>
	xs.map((x) => `M${x} ${top}L${x} ${base}`).join("")
const arches = (xs: number[], base: number, h: number): string =>
	xs.map((cx) => arch({ cx, base, r: 4.5, h })).join("")
/** An awning on two poles over a heap of goods. */
const booth = (x: number, base: number, w: number): Glyph => [
	line(posts([x + 3, x + w - 3], base - 22, base)),
	wall(dome({ cx: x + w / 2, base, r: w * 0.3, h: 9 })),
	roof(
		`M${x - 2} ${base - 20}L${x + w * 0.25} ${base - 34}L${x + w * 0.75} ${base - 34}L${x + w + 2} ${base - 20}Z`,
	),
]

/** A court of columns round a small rotunda. */
const MACELLUM: Glyph = [
	wall(box({ x: 36, top: 40, w: 28, base: 64 })),
	roof(cone({ cx: 50, base: 42, r: 21, h: 20 })),
	line(`${posts([43, 50, 57], 44, 62)}M50 22L50 15`),
	wall(box({ x: 5, top: 62, w: 90, base: 90 })),
	roof(box({ x: 2, top: 56, w: 96, base: 64 })),
	line(
		`${posts([14, 23, 32, 41, 59, 68, 77, 86], 65, 89)}${arch({ cx: 50, base: 90, r: 5, h: 17 })}`,
	),
]
/** Arcaded trading rows with a turret over the way in. */
const TRADING_ROWS: Glyph = [
	wall(box({ x: 42, top: 34, w: 16, base: 60 })),
	roof(cone({ cx: 50, base: 36, r: 13, h: 24 })),
	wall(box({ x: 5, top: 60, w: 90, base: 90 })),
	roof(hip({ cx: 50, base: 62, r: 49, h: 13, ridge: 40 })),
	line(
		`${arches([15, 29, 71, 85], 88, 16)}${arch({ cx: 50, base: 90, r: 8, h: 20 })}M50 12L50 5`,
	),
]
/** A street of shops under a row of domes. */
const COVERED_BAZAAR: Glyph = [
	...[14, 86, 32, 68].map((cx) => roof(dome({ cx, base: 62, r: 11, h: 15 }))),
	wall(box({ x: 3, top: 60, w: 94, base: 90 })),
	wall(box({ x: 34, top: 42, w: 32, base: 90 })),
	roof(arch({ cx: 50, base: 90, r: 10, h: 32 })),
	line(`${arches([12, 25, 75, 88], 90, 16)}M34 49L66 49`),
]
/** An earthen arcade with straw shades before it. */
const SHADED_ARCADE: Glyph = [
	wall(taper({ x: 6, top: 46, w: 88, base: 74, inset: 3 })),
	line(
		`M14 46L14 38M32 46L32 38M50 46L50 38M68 46L68 38M86 46L86 38${arches([20, 35, 50, 65, 80], 74, 15)}`,
	),
	...booth(6, 92, 26),
	...booth(38, 92, 26),
	...booth(70, 92, 26),
]
/** Open thatched sheds with baskets beneath. */
const THATCHED_SHEDS: Glyph = [
	line(posts([30, 70], 48, 66)),
	roof(hip({ cx: 50, base: 52, r: 34, h: 24, ridge: 16 })),
	...[26, 74].flatMap((cx) => [
		line(posts([cx - 15, cx + 15], 68, 90)),
		wall(oval(cx - 5, 86, 6, 5)),
		wall(oval(cx + 7, 87, 5, 4)),
		roof(hip({ cx, base: 72, r: 23, h: 20, ridge: 9 })),
	]),
	fine(
		"M42 30L34 50M58 30L66 50M21 54L12 70M31 54L40 70M69 54L60 70M79 54L88 70",
	),
]
/** A painted gateway before two rows of shops. */
const MARKET_GATE: Glyph = [
	...[20, 80].flatMap((cx) => [
		wall(box({ x: cx - 16, top: 54, w: 32, base: 84 })),
		roof(eaves({ cx, base: 58, r: 21, h: 16, ridge: 11 })),
		line(posts([cx - 8, cx, cx + 8], 62, 84)),
	]),
	wall(box({ x: 29, top: 42, w: 5, base: 92 })),
	wall(box({ x: 66, top: 42, w: 5, base: 92 })),
	wall(box({ x: 29, top: 46, w: 42, base: 55 })),
	roof(eaves({ cx: 50, base: 44, r: 31, h: 15, ridge: 17 })),
	roof(eaves({ cx: 50, base: 30, r: 17, h: 12, ridge: 8 })),
]
/** A row of shops with curtains across their fronts. */
const SHOP_ROW: Glyph = [
	wall(box({ x: 20, top: 40, w: 60, base: 62 })),
	roof(eaves({ cx: 50, base: 44, r: 39, h: 17, ridge: 24 })),
	line(posts([30, 40, 50, 60, 70], 47, 54)),
	wall(box({ x: 6, top: 62, w: 88, base: 90 })),
	roof("M2 68L10 57L90 57L98 68Z"),
	wall(
		"M12 69L30 69L30 79L12 79ZM41 69L59 69L59 79L41 79ZM70 69L88 69L88 79L70 79Z",
	),
	line(`${posts([18, 24, 47, 53, 76, 82], 70, 79)}${posts([35, 65], 69, 90)}`),
]
/** Long pillared rows either side of a domed kiosk. */
const PILLARED_BAZAAR: Glyph = [
	wall(box({ x: 4, top: 62, w: 92, base: 86 })),
	roof(box({ x: 2, top: 55, w: 96, base: 64 })),
	line(posts([12, 20, 28, 72, 80, 88], 64, 86)),
	wall(box({ x: 36, top: 48, w: 28, base: 86 })),
	roof(dome({ cx: 50, base: 49, r: 18, h: 20 })),
	wall(box({ x: 2, top: 85, w: 96, base: 91 })),
	line(`${arch({ cx: 50, base: 86, r: 8, h: 24 })}M50 29L50 21`),
]
/** An open hall on posts, with a laden boat drawn up beside it. */
const RIVERSIDE_HALL: Glyph = [
	wall(box({ x: 16, top: 56, w: 62, base: 70 })),
	line(posts([20, 34, 48, 62, 76], 68, 88)),
	roof(saddle({ cx: 47, base: 58, r: 42, h: 26, ridge: 35 })),
	roof(saddle({ cx: 47, base: 42, r: 24, h: 20, ridge: 21 })),
	wall(oval(64, 80, 6, 5)),
	wall(oval(76, 80, 6, 5)),
	wall("M48 80Q72 88 97 79Q92 92 80 92L62 92Q52 92 48 80Z"),
]
/** Bright tents pitched side by side, with a pennant over them. */
const TENT_FAIR: Glyph = [
	line("M50 40L50 8"),
	roof("M50 8L66 13L50 18Z"),
	wall(box({ x: 30, top: 52, w: 40, base: 74 })),
	roof(cone({ cx: 50, base: 55, r: 28, h: 25 })),
	...booth(5, 90, 28),
	...booth(67, 90, 28),
	...booth(36, 93, 28),
]
/** Flat-roofed shops hung with lines of flags. */
const FLAGGED_SHOPS: Glyph = [
	wall(taper({ x: 8, top: 46, w: 84, base: 90, inset: 3 })),
	roof(box({ x: 9, top: 40, w: 82, base: 49 })),
	line(
		"M24 40L24 12M76 40L76 12M24 14Q50 34 76 14M24 55L24 62M41 55L41 62M59 55L59 62M76 55L76 62",
	),
	roof("M31 18L39 21L34 28ZM44 23L53 23L49 31ZM60 21L68 18L66 27Z"),
	roof("M10 76L15 68L37 68L42 76ZM58 76L63 68L85 68L90 76Z"),
	line(posts([16, 36, 64, 84], 76, 90)),
]
/** Awnings and heaped mats on a low platform. */
const OPEN_MARKET: Glyph = [
	wall(taper({ x: 2, top: 74, w: 96, base: 92, inset: 7 })),
	...booth(14, 74, 28),
	...booth(58, 74, 28),
	...[24, 50, 76].map((cx) => wall(dome({ cx, base: 87, r: 9, h: 9 }))),
	line("M44 74L44 79L56 79L56 74"),
]
/** Round storehouses on a terrace, above the traders' mats. */
const STOREHOUSES: Glyph = [
	...[20, 50, 80].flatMap((cx) => [
		wall(box({ x: cx - 11, top: 46, w: 22, base: 70 })),
		roof(cone({ cx, base: 49, r: 16, h: 24 })),
		line(`M${cx - 3} 70L${cx - 3} 59L${cx + 3} 59L${cx + 3} 70`),
	]),
	wall(taper({ x: 2, top: 68, w: 96, base: 91, inset: 4 })),
	...[24, 50, 76].map((cx) => wall(dome({ cx, base: 86, r: 9, h: 9 }))),
]
/** Booths of turf with sailcloth stretched over them. */
const TURF_BOOTHS: Glyph = [
	...[
		[28, 66],
		[72, 66],
		[50, 90],
	].flatMap(([cx, base]) => [
		wall(taper({ x: cx - 22, top: base - 15, w: 44, base, inset: 2 })),
		roof(saddle({ cx, base: base - 13, r: 24, h: 20, ridge: 17 })),
		line(
			`M${cx - 4} ${base}L${cx - 4} ${base - 11}L${cx + 4} ${base - 11}L${cx + 4} ${base}`,
		),
	]),
	wall(oval(16, 85, 6, 6)),
	wall(oval(85, 85, 6, 6)),
]

/** Gabled towns have a market hall among their own drawings, and the people of the ice trade in their longhouses. */
const MARKETS: Partial<Record<SettlementStyle, Glyph>> = {
	mediterranean: MACELLUM,
	onion: TRADING_ROWS,
	domed: COVERED_BAZAAR,
	towerhouse: COVERED_BAZAAR,
	mudbrick: SHADED_ARCADE,
	thatched: THATCHED_SHEDS,
	polynesian: THATCHED_SHEDS,
	lodge: THATCHED_SHEDS,
	pagoda: MARKET_GATE,
	japanese: SHOP_ROW,
	indic: PILLARED_BAZAAR,
	stilted: RIVERSIDE_HALL,
	yurt: TENT_FAIR,
	tibetan: FLAGGED_SHOPS,
	pyramid: OPEN_MARKET,
	pueblo: OPEN_MARKET,
	andean: STOREHOUSES,
	norse: TURF_BOOTHS,
}

export const MARKET_GLYPHS = { styles: MARKETS }
