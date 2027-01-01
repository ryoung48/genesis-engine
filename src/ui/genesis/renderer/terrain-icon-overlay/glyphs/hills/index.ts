import { GLYPH_PART } from "@/ui/genesis/renderer/terrain-icon-overlay/glyphs/parts"
import type { Glyph } from "@/ui/genesis/renderer/terrain-icon-overlay/glyphs/types"
import type { HillIconKind } from "@/ui/genesis/shared/terrain-icons/types"

const { outlined, shaded, line, fine, silhouette, shadow, crown } = GLYPH_PART

/** A far hump with a nearer one lapping over it; `lift` raises the crests. */
const back = (lift: number): Glyph => [
	silhouette(`M34 70Q64 ${22 - lift} 98 72Z`),
	shadow(`M66 ${47 - lift / 2}Q84 52 98 72L76 72Z`, GLYPH_PART.cliff),
	line(`M34 70Q64 ${22 - lift} 98 72`),
]
const front = (lift: number): Glyph => [
	silhouette(`M2 82Q32 ${34 - lift} 70 82Z`),
	line(`M2 82Q32 ${34 - lift} 70 82`),
]

const leafy = (x: number, y: number, r: number): Glyph => [
	line(`M${x} ${y}V${y - r}`),
	shaded(crown({ x, y: y - r * 1.8, rx: r, ry: r * 1.05, bumps: 6 })),
]
const pine = (x: number, y: number, r: number): Glyph => [
	line(`M${x} ${y}V${y - r * 0.6}`),
	shaded(
		`M${x} ${y - r * 3.2}L${x + r * 0.7} ${y - r * 1.9}L${x + r * 0.35} ${y - r * 2}L${x + r} ${y - r * 0.5}L${x - r} ${y - r * 0.5}L${x - r * 0.35} ${y - r * 2}L${x - r * 0.7} ${y - r * 1.9}Z`,
	),
]
type Stand = (x: number, y: number, r: number) => Glyph

/** Trees over both slopes, those higher up drawn first. */
const wooded = (tree: Stand, lift: number): Glyph => [
	...back(lift),
	...tree(56, 48 - lift / 2, 5),
	...tree(68, 45 - lift / 2, 6),
	...tree(80, 55, 5),
	...tree(74, 66, 5.5),
	...tree(89, 70, 4.5),
	...front(lift),
	...tree(29, 57 - lift / 2, 5.5),
	...tree(40, 61 - lift / 2, 6),
	...tree(18, 69, 5),
	...tree(30, 74, 6),
	...tree(50, 72, 5),
	...tree(10, 82, 4.5),
	...tree(60, 82, 5),
]

const cottage = (x: number, y: number): Glyph => [
	outlined(`M${x - 7} ${y}V${y - 7}H${x + 7}V${y}Z`),
	shaded(`M${x - 10} ${y - 6}L${x - 3} ${y - 15}H${x + 5}L${x + 10} ${y - 6}Z`),
	fine(`M${x - 2} ${y}v-4h4v4`),
]
/** Terraced fields following the slopes, with a homestead and a hedge. */
const farmed = (lift: number, house: number): Glyph => [
	...back(lift),
	fine(
		`M50 ${52 - lift / 2}Q64 ${44 - lift / 2} 80 ${52 - lift / 2}M46 62Q64 52 88 62M62 ${46 - lift / 2}l-6 20M74 ${48 - lift / 2}l2 18`,
	),
	...front(lift),
	fine(
		`M21 ${64 - lift / 2}Q32 ${56 - lift / 2} 45 ${64 - lift / 2}M13 72Q32 61 54 72M7 78Q32 67 63 79M24 ${62 - lift / 2}l-5 14M34 ${60 - lift / 2}l1 16M44 ${64 - lift / 2}l7 13`,
	),
	...cottage(house, 88),
	line("M4 90q4-6 8 0q4-6 8 0M62 88q4-6 8 0q4-6 8 0"),
	fine("M74 80h18M76 84h18"),
]

const boulder = (x: number, y: number, r: number): Glyph => [
	shaded(
		`M${x - r} ${y}L${x - r * 0.7} ${y - r}L${x + r * 0.2} ${y - r * 1.3}L${x + r} ${y - r * 0.5}L${x + r * 0.9} ${y}Z`,
	),
]
/** Broken crests, bare rock and fallen stones. */
const rocky = (lift: number): Glyph => [
	silhouette(
		`M34 70L46 52L52 ${44 - lift}L58 46L64 ${32 - lift}L72 42L78 ${40 - lift}L86 56L98 72Z`,
	),
	shadow(
		`M64 ${32 - lift}L72 42L78 ${40 - lift}L86 56L98 72L74 72L72 52Z`,
		GLYPH_PART.cliff,
	),
	line(
		`M34 70L46 52L52 ${44 - lift}L58 46L64 ${32 - lift}L72 42L78 ${40 - lift}L86 56L98 72`,
	),
	fine(`M64 ${32 - lift}L60 50L64 62M52 ${44 - lift}L50 60`),
	silhouette(
		`M2 82L14 66L22 ${58 - lift}L28 61L34 ${47 - lift}L44 58L50 ${56 - lift}L58 70L70 82Z`,
	),
	shadow(
		`M34 ${47 - lift}L44 58L50 ${56 - lift}L58 70L70 82L46 82L42 66Z`,
		GLYPH_PART.cliff,
	),
	line(
		`M2 82L14 66L22 ${58 - lift}L28 61L34 ${47 - lift}L44 58L50 ${56 - lift}L58 70L70 82`,
	),
	fine(`M34 ${47 - lift}L30 64L34 74M22 ${58 - lift}L20 72M14 74h10`),
	...boulder(16, 90, 6),
	...boulder(30, 88, 4),
	...boulder(66, 90, 7),
	...boulder(80, 84, 4),
]

/** Open turf with tufts and a stone or two. */
const grassy = (lift: number, stone: number): Glyph => [
	...back(lift),
	fine(`M60 ${56 - lift / 2}l2-5l2 5M76 60l2-5l2 5M68 68l2-5l2 5`),
	...front(lift),
	fine(
		`M24 ${66 - lift / 2}l2-5l2 5M40 70l2-5l2 5M18 76l2-5l2 5M52 78l2-5l2 5M34 80l2-5l2 5M10 89l2-5l2 5M74 86l2-5l2 5`,
	),
	...boulder(stone, 89, 5),
]

export const HILL_GLYPHS: Record<HillIconKind, readonly Glyph[]> = {
	hill: [grassy(0, 60), grassy(8, 26), grassy(-6, 84)],
	hillWooded: [wooded(leafy, 0), wooded(leafy, 8)],
	hillPine: [wooded(pine, 0), wooded(pine, 8)],
	hillFarm: [farmed(0, 46), farmed(8, 30), farmed(-4, 52)],
	hillRocky: [rocky(0), rocky(8), rocky(-4)],
}
