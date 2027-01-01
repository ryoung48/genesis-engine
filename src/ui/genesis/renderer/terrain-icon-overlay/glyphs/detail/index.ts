import { GLYPH_PART } from "@/ui/genesis/renderer/terrain-icon-overlay/glyphs/parts"
import { PEAKS } from "@/ui/genesis/renderer/terrain-icon-overlay/glyphs/peaks"
import type {
	Glyph,
	GlyphPart,
	PeakParams,
	SnowPeakParams,
} from "@/ui/genesis/renderer/terrain-icon-overlay/glyphs/types"
import type { TerrainIconKind } from "@/ui/genesis/shared/terrain-icons/types"

const { outlined, shaded, line, fine, silhouette, shadow, crown, conifer } =
	GLYPH_PART

const ground = line("M24 95Q40 92 50 95Q62 97 78 94")
/** A trunk that flares into its roots, with bark and two boughs. */
const bole = (top: number): GlyphPart[] => [
	line(`M45 ${top}Q47 84 40 94M55 ${top}Q53 84 60 94`),
	fine(`M50 ${top + 4}V88M47 ${top}L36 ${top - 12}M53 ${top}L65 ${top - 10}`),
	ground,
]
/** Little scallops of foliage inside a crown. */
const leaves = (at: readonly (readonly [number, number])[]): GlyphPart =>
	fine(at.map(([x, y]) => `M${x - 6} ${y}q6 7 12 0`).join(""))

const oak: Glyph = [
	...bole(68),
	shaded(crown({ x: 50, y: 42, rx: 33, ry: 29, bumps: 11 })),
	leaves([
		[38, 28],
		[60, 32],
		[32, 46],
		[52, 48],
		[68, 52],
		[42, 62],
	]),
]
const elm: Glyph = [
	...bole(62),
	shaded(crown({ x: 30, y: 46, rx: 20, ry: 18, bumps: 7 })),
	shaded(crown({ x: 70, y: 44, rx: 21, ry: 19, bumps: 7 })),
	shaded(crown({ x: 50, y: 25, rx: 24, ry: 20, bumps: 8 })),
	leaves([
		[44, 20],
		[58, 30],
		[28, 48],
		[72, 46],
	]),
]
const birch: Glyph = [
	line("M46 94Q49 66 47 30M55 94Q53 66 53 30"),
	fine("M47 82H52M50 72H54M46 64H51M49 55H54M48 46H52M50 60L70 46"),
	ground,
	shaded(crown({ x: 50, y: 28, rx: 19, ry: 25, bumps: 10 })),
	shaded(crown({ x: 72, y: 45, rx: 11, ry: 10, bumps: 6 })),
	leaves([
		[44, 18],
		[56, 28],
		[46, 40],
	]),
]

const spruce: Glyph = [
	line("M46 94V80M54 94V80"),
	ground,
	shaded(conifer({ top: 4, bottom: 82, halfWidth: 30, tiers: 5, droop: 6 })),
	fine(
		"M50 26L42 32M50 26L58 32M50 42L38 50M50 42L62 50M50 58L33 66M50 58L67 66M50 73L32 80M50 73L68 80",
	),
]
const fir: Glyph = [
	line("M46 94V78M54 94V78"),
	ground,
	shaded(conifer({ top: 2, bottom: 80, halfWidth: 22, tiers: 7, droop: 4 })),
	fine("M50 8V76"),
]
const pine: Glyph = [
	line("M47 94Q50 60 49 24M54 94Q53 60 52 24M50 50L70 42M50 66L28 56"),
	fine("M49 82l3-4M50 70l3-4"),
	ground,
	shaded("M26 30Q30 12 50 10Q72 12 76 28Q62 36 50 30Q40 38 26 30Z"),
	shaded("M56 44Q66 30 84 36Q92 46 82 48Q68 52 56 44Z"),
	shaded("M10 58Q18 44 34 48Q46 56 36 60Q22 66 10 58Z"),
]

const redwood = (lean: number): Glyph => [
	line(`M42 94Q46 80 ${45 + lean} 60M58 94Q54 80 ${55 + lean} 60`),
	fine(`M47 92V68M53 90V72`),
	ground,
	shaded(conifer({ top: 2, bottom: 68, halfWidth: 22, tiers: 7, droop: 4 })),
]

const larch = (top: number): Glyph => {
	const tiers = [1, 2, 3, 4, 5].map((k) => {
		const y = top + 14 * k
		const wide = 7 + 5 * k
		return `M50 ${y - 9}Q${50 - wide * 0.5} ${y - 6} ${50 - wide} ${y + 3}M50 ${y - 9}Q${50 + wide * 0.5} ${y - 6} ${50 + wide} ${y + 3}`
	})
	const needles = [2, 3, 4, 5].map((k) => {
		const y = top + 14 * k
		const wide = 3 + 4 * k
		return `M${50 - wide} ${y - 3}l-2 6M${50 - wide * 0.5} ${y - 6}l-2 6M${50 + wide} ${y - 3}l2 6M${50 + wide * 0.5} ${y - 6}l2 6`
	})
	return [
		line(`M50 95V${top}`),
		ground,
		line(tiers.join("")),
		fine(needles.join("")),
	]
}

const frond = ({ x, y }: { x: number; y: number }, dx: number, dy: number) => {
	const bend = [x + dx * 0.55, y + Math.min(dy, 0) - 14] as const
	const leaflets = [0.35, 0.55, 0.75].map((t) => {
		const px = (1 - t) ** 2 * x + 2 * t * (1 - t) * bend[0] + t * t * (x + dx)
		const py = (1 - t) ** 2 * y + 2 * t * (1 - t) * bend[1] + t * t * (y + dy)
		return `M${px} ${py}l${dx * 0.06} ${11 - t * 5}`
	})
	return [
		line(`M${x} ${y}Q${bend[0]} ${bend[1]} ${x + dx} ${y + dy}`),
		fine(leaflets.join("")),
	]
}
const palm = (lean: number, height: number): Glyph => {
	const head = { x: 50 + lean, y: 94 - height }
	const rings = [0.15, 0.32, 0.49, 0.66, 0.83].map(
		(t) => `M${47 + lean * t * t} ${94 - height * t}h7`,
	)
	return [
		line(
			`M46 94Q${47 + lean * 0.2} ${94 - height * 0.5} ${head.x - 2} ${head.y}`,
		),
		line(
			`M54 94Q${53 + lean * 0.2} ${94 - height * 0.5} ${head.x + 3} ${head.y}`,
		),
		fine(rings.join("")),
		ground,
		...[
			[-40, 20],
			[40, 22],
			[-38, -2],
			[38, 0],
			[-18, -24],
			[22, -22],
		].flatMap(([dx, dy]) => frond(head, dx, dy)),
		outlined(crown({ x: head.x - 4, y: head.y + 6, rx: 4, ry: 4, bumps: 4 })),
		outlined(crown({ x: head.x + 5, y: head.y + 6, rx: 4, ry: 4, bumps: 4 })),
	]
}

const rainforest: readonly Glyph[] = [
	[
		line("M46 94Q49 76 46 58M54 94Q51 76 55 58"),
		line("M46 82Q36 88 30 95M54 82Q64 88 70 95"),
		ground,
		shaded(crown({ x: 50, y: 55, rx: 38, ry: 13, bumps: 11 })),
		fine("M30 64Q26 78 32 86M68 66Q74 76 70 88"),
		shaded(crown({ x: 50, y: 29, rx: 29, ry: 18, bumps: 10 })),
		leaves([
			[40, 24],
			[60, 30],
			[34, 56],
			[66, 54],
		]),
	],
	[
		line("M47 94V26M53 94V26M47 80Q38 90 30 95M53 80Q62 90 70 95"),
		line("M50 52L28 44M50 44L74 36"),
		ground,
		shaded(crown({ x: 26, y: 40, rx: 20, ry: 10, bumps: 7 })),
		shaded(crown({ x: 74, y: 32, rx: 21, ry: 11, bumps: 7 })),
		shaded(crown({ x: 50, y: 17, rx: 30, ry: 13, bumps: 10 })),
		fine("M22 50Q20 66 26 74M76 42Q80 60 74 70"),
	],
]

const acacia: readonly Glyph[] = [
	[
		line("M46 94Q52 74 44 62L24 44M56 94Q56 72 50 62M48 62L60 52L78 42"),
		fine("M44 62L42 44M60 52L56 40M30 49L18 44M70 46L84 46"),
		ground,
		shaded(
			"M4 46Q8 34 22 34Q30 22 50 26Q68 18 80 30Q96 32 96 44Q78 50 62 45Q46 54 30 47Q16 52 4 46Z",
		),
		leaves([
			[24, 38],
			[44, 34],
			[66, 32],
			[80, 40],
		]),
	],
	[
		line("M46 94Q42 74 52 62L74 50M54 94Q50 76 58 66M52 62L32 52"),
		ground,
		shaded("M4 54Q8 40 24 40Q36 34 52 42Q66 46 62 54Q46 60 30 55Q14 62 4 54Z"),
		shaded("M40 38Q46 22 66 24Q86 18 96 36Q94 46 78 43Q62 50 40 38Z"),
		leaves([
			[24, 47],
			[66, 32],
			[82, 36],
		]),
	],
]

const baobab: readonly Glyph[] = [
	[
		shaded(
			"M30 94Q38 70 34 48L18 30L38 42L42 22L50 42L64 22L62 42L84 30L66 50Q62 70 72 94Z",
		),
		fine("M42 92Q46 70 42 50M56 92Q52 72 58 52M30 94L22 97M72 94L80 97"),
		ground,
		outlined(crown({ x: 17, y: 25, rx: 15, ry: 9, bumps: 7 })),
		outlined(crown({ x: 83, y: 25, rx: 15, ry: 9, bumps: 7 })),
		outlined(crown({ x: 39, y: 16, rx: 15, ry: 9, bumps: 7 })),
		outlined(crown({ x: 66, y: 15, rx: 15, ry: 9, bumps: 7 })),
	],
]

const laurel: readonly Glyph[] = [
	[
		...bole(68),
		shaded(crown({ x: 50, y: 46, rx: 39, ry: 24, bumps: 12 })),
		leaves([
			[34, 36],
			[58, 34],
			[28, 52],
			[48, 50],
			[70, 50],
		]),
	],
	// An olive, low and twisted.
	[
		line("M42 94Q54 82 44 70Q40 60 30 56M56 94Q62 80 54 70Q58 60 68 54"),
		fine("M48 90Q56 80 48 70"),
		ground,
		shaded(crown({ x: 28, y: 44, rx: 22, ry: 15, bumps: 9 })),
		shaded(crown({ x: 68, y: 40, rx: 25, ry: 17, bumps: 10 })),
		leaves([
			[24, 44],
			[62, 36],
			[76, 46],
		]),
	],
]

const cypress: readonly Glyph[] = [
	[
		line("M46 94V80M54 94V80"),
		ground,
		shaded(
			"M50 4Q60 14 60 26Q68 38 66 50Q72 66 62 76Q50 88 38 76Q28 66 34 52Q32 38 40 28Q40 14 50 4Z",
		),
		fine("M48 18l5 8M44 34l7 10M56 42l5 9M40 54l8 11M54 62l7 9"),
	],
	// An umbrella pine.
	[
		line("M47 94Q53 72 48 48M55 94Q59 72 54 48M50 64L32 48M53 58L70 46"),
		ground,
		shaded(
			"M8 48Q10 34 26 34Q34 20 52 24Q72 20 78 34Q94 36 92 48Q72 56 50 50Q28 56 8 48Z",
		),
		leaves([
			[28, 40],
			[50, 34],
			[72, 40],
			[50, 44],
		]),
	],
]

const snag: readonly Glyph[] = [
	[
		line("M44 94Q48 60 47 22L50 28L53 20Q52 60 58 94"),
		line("M48 66L28 44V28M52 54L72 36L76 20M48 40L36 24"),
		fine("M28 40L16 36M72 36L86 34M36 28L30 20M50 78q4 6 0 10"),
		ground,
	],
	[
		line("M44 94L50 28M58 94L55 26M48 70L76 52V36M50 52L28 36L26 20"),
		fine("M76 46L88 42M28 36L16 34M52 40L62 24"),
		ground,
	],
]

const cactus: readonly Glyph[] = [
	[
		outlined(
			"M42 94V62H32Q20 62 20 50V38Q25 32 30 38V50Q30 53 34 53H42V20Q50 8 58 20V60H66Q70 60 70 56V44Q75 38 80 44V58Q80 70 68 70H58V94Z",
		),
		fine("M47 88V18M53 88V18M25 40V52Q26 58 40 58M75 46V58Q74 65 60 65"),
		ground,
	],
	[
		outlined("M36 94Q24 78 36 62Q44 54 52 64Q60 78 50 94Z"),
		outlined("M52 70Q50 50 64 44Q78 42 78 58Q74 74 56 76Z"),
		outlined("M30 62Q14 54 20 38Q30 28 40 40Q44 54 34 62Z"),
		fine("M40 72l3 3M44 82l3 3M64 54l3 3M68 64l3 3M28 42l3 3M30 52l3 3"),
		ground,
	],
]

/** The plain peak, with spurs running off its ridge, gullies in its lit side and boulders at its foot. */
function peak({ ridge, face }: PeakParams, detail: string): Glyph {
	return [
		silhouette(`${ridge}Z`),
		shadow(face, GLYPH_PART.cliff),
		line(ridge),
		fine(detail),
	]
}

function snowPeak({ ridge, face, cap }: SnowPeakParams, detail: string): Glyph {
	return [
		silhouette(`${ridge}Z`),
		shadow(face, GLYPH_PART.cliff),
		line(cap),
		line(ridge),
		fine(detail),
	]
}

const HIGH_DETAIL =
	"M58 30L54 42L56 50L50 60L51 68M47 45L42 55L43 62L36 70M32 57L29 66L22 72M68 44L66 56L72 64M56 50L64 60M43 62L50 70M10 78q4-5 9 0M21 80q3-3 6 0M84 78q4-5 9 0"
const LOW_DETAIL =
	"M54 43L50 53L52 60L45 68L47 74M46 50L40 60L32 68M36 60L34 70L26 76M66 56L64 66L70 72M52 60L60 68M12 79q4-4 8 0M84 79q4-5 9 0M93 80q2-3 4 0"
const SHOULDER_DETAIL =
	"M62 36L58 48L60 56L54 66L56 72M31 54L34 64L28 71M46 55L44 64L36 72M71 50L70 62L78 70M60 56L68 66M10 79q4-5 9 0M21 81q3-3 6 0M88 80q3-4 7 0"
const LEANING_DETAIL =
	"M46 33L42 46L45 54L38 64L40 71M36 48L32 60L22 68M57 48L54 60L62 70M45 54L52 64M28 55L30 62M10 78q4-4 8 0M83 78q4-5 9 0M93 79q2-3 4 0"

const HIGH_SNOW =
	"M56 58L52 68M60 47L62 60L68 70M42 55L36 68M32 57L28 68L18 74M53 36l4 5M63 40l-3 6M10 79q4-5 9 0M84 79q4-5 9 0"
const LEANING_SNOW =
	"M44 55L40 66M49 49L52 62L60 70M30 55L24 66L14 72M44 40l4 5M53 42l-3 6M10 79q4-4 8 0M84 78q4-5 9 0"

/** In the order of the plain drawings, so each peak keeps its outline as the detail fades in. */
const DETAIL: Partial<Record<TerrainIconKind, readonly Glyph[]>> = {
	mountain: [
		peak(PEAKS.high, HIGH_DETAIL),
		peak(PEAKS.low, LOW_DETAIL),
		peak(PEAKS.shoulder, SHOULDER_DETAIL),
		peak(PEAKS.leaning, LEANING_DETAIL),
	],
	snowPeak: [
		snowPeak(PEAKS.highSnow, HIGH_SNOW),
		snowPeak(PEAKS.leaningSnow, LEANING_SNOW),
	],
	rainforest,
	palm: [palm(7, 56), palm(-9, 48), palm(2, 62)],
	acacia,
	baobab,
	laurel,
	oak: [oak, oak, elm, birch],
	redwood: [redwood(0), redwood(2)],
	spruce: [spruce, spruce, fir, pine],
	larch: [larch(8), larch(18)],
	cypress,
	snag,
	cactus,
}

const boulder = (path: string): GlyphPart => ({
	...shaded(path),
	weight: 0.9,
})
const ROCKS: readonly Glyph[] = [
	[
		boulder("M10 80L18 56L36 46L52 58L58 80Z"),
		boulder("M50 82L58 66L74 62L88 72L92 82Z"),
		fine("M36 46L34 62L42 70M74 62L72 72M2 84H14M62 86H80"),
	],
	[
		boulder("M26 80L30 50L44 30L60 38L72 58L76 80Z"),
		fine("M44 30L46 50L56 60L54 74M46 50L34 60M12 82q5-7 11 0M82 82q4-6 9 0"),
	],
	[
		boulder("M8 82L16 68L32 66L40 82Z"),
		boulder("M34 76L44 58L62 54L72 76Z"),
		boulder("M62 84L72 70L88 72L94 84Z"),
	],
]
const ROCKY: ReadonlySet<TerrainIconKind> = new Set([
	"scrub",
	"stipple",
	"tundra",
])

export const DETAIL_GLYPHS = {
	of: (kind: TerrainIconKind): readonly Glyph[] | null => DETAIL[kind] ?? null,
	rocksOn: (kind: TerrainIconKind): readonly Glyph[] | null =>
		ROCKY.has(kind) ? ROCKS : null,
}
