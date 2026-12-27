import { Delaunay } from "d3-delaunay"
import * as THREE from "three"
import { HASH } from "@/model/shared/random/hash"
import { uiTerrainIcons as style } from "@/ui/components/tokens"
import type {
	ClumpParams,
	ConiferParams,
	CrescentParams,
	CrownParams,
	DrawGlyphParams,
	DrawTileParams,
	Glyph,
	GlyphPart,
	MesaParams,
	PalmParams,
	PatchKind,
	PatchParams,
	PeakParams,
	SnowPeakParams,
	TileParams,
} from "@/ui/genesis/renderer/terrain-icon-overlay/glyphs/types"
import { PEN } from "@/ui/genesis/renderer/terrain-icon-overlay/pen"
import type {
	PenPoint,
	Shading,
} from "@/ui/genesis/renderer/terrain-icon-overlay/pen/types"
import { TERRAIN_ICONS } from "@/ui/genesis/shared/terrain-icons"
import type {
	PlantGroup,
	TerrainIconKind,
} from "@/ui/genesis/shared/terrain-icons/types"

const UNITS = 100
/** Marks the inside of a drawing, which hides icons behind it without showing. */
const SILHOUETTE_ALPHA = 0.15
const PEN_SEED = 7
/** Closest two plants in a clump stand, and how far it spreads, in plant widths. */
const CLUMP_SPACING = 0.66
const CLUMP_REACH = 1.45
const GROUPS = TERRAIN_ICONS.groups
const COLUMNS = 16
const PAINT_SLICE_MS = 8
/** Columns of the atlas that hold one plant, a few, and a whole grove. Relief uses every column. */
const GROUP_COLUMNS: Record<PlantGroup, readonly [number, number]> = {
	single: [0, 2],
	few: [2, 7],
	grove: [7, COLUMNS],
}
const GROUP_PLANTS: Record<PlantGroup, readonly [number, number]> = {
	single: [1, 1],
	few: [2, 4],
	grove: [4, 10],
}
/** Largest reach of a patch in its tile, by group, and the gap between its marks in mark widths. */
const PATCH_REACH: Record<PlantGroup, number> = {
	single: 0.2,
	few: 0.32,
	grove: 0.46,
}
const PATCH_FLATTENING = 0.62
const PATCH_GAP = {
	grass: 0.9,
	tundra: 1,
	scrub: 1.05,
	stipple: 1.5,
	marsh: 1.15,
}
/** How far a mud plate strays from its even row, in plate widths. */
const PLATE_JITTER = 0.8
const PATCH_TRIES = 1200
const CLIFF: Shading = {
	tone: 0.6,
	from: [0.5, 0],
	to: [0.45, 1.05],
	lines: { slope: 0.42, gap: 1.7 },
}
const HOLLOW: Shading = {
	tone: 0.5,
	from: [0.4, 0],
	to: [0.9, 1],
	lines: { slope: 0.55, gap: 2.4 },
}
const CROWN: Shading = {
	tone: 0.55,
	from: [0.9, 1],
	to: [0.45, 0.35],
	lines: null,
}

const outlined = (path: string): GlyphPart => ({
	path,
	solid: true,
	inked: true,
	shading: null,
})
const shaded = (path: string): GlyphPart => ({
	...outlined(path),
	shading: CROWN,
})
const line = (path: string): GlyphPart => ({ ...outlined(path), solid: false })
const silhouette = (path: string): GlyphPart => ({
	...outlined(path),
	inked: false,
})
const shadow = (path: string, shading: Shading): GlyphPart => ({
	path,
	solid: false,
	inked: false,
	shading,
})

function peak({ ridge, face }: PeakParams): Glyph {
	return [silhouette(`${ridge}Z`), shadow(face, CLIFF), line(ridge)]
}

function snowPeak({ ridge, face, cap }: SnowPeakParams): Glyph {
	return [silhouette(`${ridge}Z`), shadow(face, CLIFF), line(cap), line(ridge)]
}

/** A cone that steepens to an open crater, under a plume of smoke. */
function volcano(smoke: string): Glyph {
	const slopes = "M1 80Q20 75 30 58Q36 47 39 36L45 39L52 37L61 36"
	return [
		silhouette(`${slopes}Q65 48 72 59Q82 75 99 80Z`),
		shadow(
			"M52 37L61 36Q65 48 72 59Q80 72 92 78L74 82L48 78Q55 58 52 37Z",
			CLIFF,
		),
		line(`${slopes}Q65 48 72 59Q82 75 99 80`),
		line("M39 36Q50 30 61 36"),
		line(smoke),
	]
}

/** Level cap, sheer cliff and a skirt of rubble. */
function mesa({ rim, face, strata, foot }: MesaParams): Glyph {
	const [left, right, y] = foot
	const cliffFoot = Number.parseFloat(rim)
	const ridge = `M${left} ${y}Q${(left + cliffFoot) / 2} ${y - 4} ${rim}Q${right - 12} ${y - 6} ${right} ${y}`
	return [
		silhouette(`${ridge}Z`),
		shadow(face, CLIFF),
		line(strata),
		line(ridge),
	]
}

/** A dune with its horns pointing downwind and its steep side in the hollow between them. */
function crescent({ x, y, size }: CrescentParams): Glyph {
	const at = (path: string) => {
		let axis = 0
		return path.replace(/[\d.]+/g, (value) =>
			String((axis++ % 2 ? y : x) + Number(value) * size),
		)
	}
	const ridge = "M2 70Q14 36 44 24Q82 26 98 64"
	const hollow = "Q80 46 56 47Q26 48 2 70"
	return [
		silhouette(at(`${ridge}${hollow}Z`)),
		shadow(at("M44 24Q82 26 98 64Q80 46 56 47Q58 34 44 24Z"), HOLLOW),
		line(at(`M98 64${hollow}`)),
		line(at(ridge)),
	]
}

function crown({ x, y, rx, ry, bumps }: CrownParams): string {
	const point = (k: number) => {
		const angle = (2 * Math.PI * k) / bumps - Math.PI / 2
		return [x + Math.cos(angle) * rx, y + Math.sin(angle) * ry]
	}
	const chord = Math.hypot(point(1)[0] - point(0)[0], point(1)[1] - point(0)[1])
	const arcs = Array.from({ length: bumps }, (_, k) => {
		const [px, py] = point(k + 1)
		return `A${chord * 0.58} ${chord * 0.58} 0 0 1 ${px} ${py}`
	})
	return `M${point(0).join(" ")}${arcs.join("")}Z`
}

function conifer({
	top,
	bottom,
	halfWidth,
	tiers,
	droop,
}: ConiferParams): string {
	const step = (bottom - top) / tiers
	const right: string[] = []
	const left: string[] = []
	for (let tier = 1; tier <= tiers; tier++) {
		const y = top + step * tier
		const wide = halfWidth * (0.1 + (0.9 * tier) / tiers)
		const inner = tier === tiers ? 0 : wide * 0.6
		right.push(`L${50 + wide} ${y + droop}L${50 + inner} ${y}`)
		left.unshift(`L${50 - inner} ${y}L${50 - wide} ${y + droop}`)
	}
	return `M50 ${top}${right.join("")}${left.join("")}Z`
}

function palm({ lean, height }: PalmParams): Glyph {
	const x = 50 + lean
	const y = 94 - height
	const frond = (dx: number, dy: number, lift: number) =>
		`M${x} ${y}Q${x + dx * 0.55} ${y - lift} ${x + dx} ${y + dy}`
	return [
		line(`M50 94Q${50 + lean * 0.2} ${94 - height * 0.5} ${x} ${y}`),
		line(
			[
				frond(-38, 22, 14),
				frond(38, 22, 14),
				frond(-36, 0, 20),
				frond(36, 0, 20),
				frond(-20, -20, 18),
				frond(20, -20, 18),
				frond(-20, 32, -2),
				frond(20, 32, -2),
			].join(""),
		),
		line("M34 94H68"),
	]
}

const trunk = (top: number): GlyphPart =>
	line(`M46 94V${top}M54 94V${top}M28 95H76`)

const HIGH_PEAK: PeakParams = {
	ridge:
		"M2 76Q10 74 17 67L25 64L32 57L40 56L47 45L52 42L58 30Q64 36 68 44L76 53Q85 66 98 72",
	face: "M58 30Q64 36 68 44L76 53L88 67L78 76L44 74L50 62L54 48Z",
}

const SHOULDER_PEAK: PeakParams = {
	ridge:
		"M1 77Q8 75 15 68L24 60L31 54L38 58L46 55L54 45L62 36Q67 42 71 50L80 59Q88 69 99 74",
	face: "M62 36Q67 42 71 50L80 59L90 69L80 78L50 76L55 65L59 52Z",
}

const LOW_PEAK: PeakParams = {
	ridge: "M2 76Q16 73 26 64L36 60L46 50L54 43Q61 48 66 56L76 63Q86 71 98 75",
	face: "M54 43Q61 48 66 56L76 63L86 72L76 79L42 77L47 66L51 55Z",
}

const LEANING_PEAK: PeakParams = {
	ridge:
		"M3 75L12 68L20 66L28 55L36 48L42 36L46 33Q53 40 57 48L66 55L74 64Q84 71 97 74",
	face: "M46 33Q53 40 57 48L66 55L78 69L68 77L34 75L39 63L43 48Z",
}

const GLYPHS: Record<TerrainIconKind, readonly Glyph[]> = {
	mountain: [
		peak(HIGH_PEAK),
		peak(LOW_PEAK),
		peak(SHOULDER_PEAK),
		peak(LEANING_PEAK),
	],
	snowPeak: [
		snowPeak({
			ridge: HIGH_PEAK.ridge,
			face: "M71 48L76 53L88 67L78 76L44 74L49 56L55 54L60 47L65 52Z",
			cap: "M42 52L47 54L51 49L55 54L60 47L65 52L71 48",
		}),
		snowPeak({
			ridge: LEANING_PEAK.ridge,
			face: "M60 50L66 55L78 69L68 77L34 75L39 63L44 53L49 47L54 52Z",
			cap: "M31 52L36 55L40 48L44 53L49 47L54 52L60 50",
		}),
	],
	volcano: [
		volcano(
			"M47 33Q37 26 44 19Q51 13 43 4M54 33Q65 27 58 19Q54 12 66 6Q70 3 68 0",
		),
		volcano(
			"M46 33Q42 24 52 20Q48 11 60 8Q68 7 70 1M55 33Q58 26 66 27Q66 18 76 18Q84 17 87 10",
		),
	],
	hill: [
		[line("M4 64Q24 36 52 58M40 50Q64 34 97 62M26 76Q46 60 74 76")],
		[
			line("M10 72Q34 44 66 66M50 56Q70 42 94 66"),
			line("M48 53L56 62M78 51L85 60"),
		],
		[line("M4 70Q28 48 54 68M34 54Q58 38 84 56M54 72Q74 56 98 72")],
	],
	mesa: [
		mesa({
			rim: "26 60L28 40L31 37L50 36L70 37L73 40L75 60",
			face: "M57 36L70 37L73 40L75 60L97 77L62 78L60 60Z",
			strata: "M29 43L73 43M26 60L75 60M40 46V54",
			foot: [2, 98, 77],
		}),
		mesa({
			rim: "18 61L20 47L23 44L52 43L81 44L83 47L85 61",
			face: "M67 44L81 44L83 47L85 61L98 77L72 78L70 61Z",
			strata: "M21 50L83 50M18 61L85 61M38 52V57M56 52V58",
			foot: [2, 98, 77],
		}),
		mesa({
			rim: "38 60L40 33L42 30L52 29L61 30L63 33L65 60",
			face: "M53 29L61 30L63 33L65 60L95 77L57 78L55 60Z",
			strata: "M40 37L63 37M38 60L65 60",
			foot: [4, 96, 77],
		}),
		[
			...mesa({
				rim: "61 56L63 37L65 34L73 33L80 34L82 37L84 56",
				face: "M74 33L80 34L82 37L84 56L97 75L77 76L75 56Z",
				strata: "M61 56L84 56",
				foot: [44, 98, 75],
			}),
			...mesa({
				rim: "14 64L16 51L18 48L36 47L53 48L55 51L57 64",
				face: "M43 47L53 48L55 51L57 64L78 80L48 80L45 64Z",
				strata: "M17 54L55 54M14 64L57 64",
				foot: [2, 78, 80],
			}),
		],
	],
	dune: [
		crescent({ x: 6, y: 16, size: 0.86 }),
		[
			...crescent({ x: 40, y: 12, size: 0.56 }),
			...crescent({ x: 0, y: 36, size: 0.66 }),
		],
		[
			...crescent({ x: 6, y: 8, size: 0.5 }),
			...crescent({ x: 52, y: 26, size: 0.46 }),
			...crescent({ x: 12, y: 48, size: 0.56 }),
		],
		[
			...crescent({ x: 24, y: 6, size: 0.74 }),
			...crescent({ x: 0, y: 50, size: 0.44 }),
		],
	],
	stipple: [[line("M42 50L58 52")]],
	rainforest: [
		[
			line("M45 94Q49 76 46 60M55 94Q52 76 55 60M26 95H78"),
			shaded(crown({ x: 50, y: 56, rx: 36, ry: 13, bumps: 8 })),
			shaded(crown({ x: 50, y: 30, rx: 27, ry: 17, bumps: 7 })),
		],
		[
			line("M45 94Q49 76 46 56M55 94Q52 76 55 56M26 95H78"),
			shaded(crown({ x: 31, y: 52, rx: 22, ry: 15, bumps: 6 })),
			shaded(crown({ x: 69, y: 47, rx: 22, ry: 15, bumps: 6 })),
			shaded(crown({ x: 50, y: 28, rx: 23, ry: 16, bumps: 7 })),
		],
	],
	palm: [palm({ lean: 7, height: 54 }), palm({ lean: -8, height: 46 })],
	acacia: [
		[
			line("M50 94Q52 72 46 62L26 46M47 64L58 54L76 44M32 95H70"),
			shaded("M6 46Q14 24 48 24Q86 22 95 44Q70 52 50 48Q26 54 6 46Z"),
		],
		[
			line("M48 94Q46 72 54 62L74 50M53 64L34 52M30 95H68"),
			shaded("M4 54Q10 38 36 38Q60 38 62 52Q34 60 4 54Z"),
			shaded("M42 40Q50 24 70 24Q92 26 96 40Q68 48 42 40Z"),
		],
	],
	baobab: [
		[
			shaded(
				"M32 94Q38 70 34 48L20 32L38 42L44 24L50 42L62 24L62 42L82 32L66 50Q62 70 70 94Z",
			),
			outlined(crown({ x: 20, y: 27, rx: 14, ry: 9, bumps: 5 })),
			outlined(crown({ x: 80, y: 27, rx: 14, ry: 9, bumps: 5 })),
			outlined(crown({ x: 50, y: 17, rx: 20, ry: 10, bumps: 6 })),
		],
	],
	laurel: [
		[trunk(70), shaded(crown({ x: 50, y: 48, rx: 36, ry: 23, bumps: 7 }))],
		[
			trunk(70),
			shaded(crown({ x: 33, y: 54, rx: 22, ry: 17, bumps: 6 })),
			shaded(crown({ x: 63, y: 46, rx: 26, ry: 21, bumps: 7 })),
		],
	],
	oak: [
		[trunk(72), shaded(crown({ x: 50, y: 44, rx: 30, ry: 29, bumps: 7 }))],
		[trunk(72), shaded(crown({ x: 50, y: 46, rx: 27, ry: 27, bumps: 6 }))],
	],
	redwood: [
		[
			trunk(82),
			shaded(
				conifer({ top: 2, bottom: 82, halfWidth: 24, tiers: 4, droop: 3 }),
			),
		],
		[
			trunk(74),
			shaded(
				conifer({ top: 2, bottom: 74, halfWidth: 20, tiers: 4, droop: 3 }),
			),
		],
	],
	spruce: [
		[
			trunk(82),
			shaded(
				conifer({ top: 8, bottom: 82, halfWidth: 27, tiers: 3, droop: 4 }),
			),
		],
		[
			trunk(82),
			shaded(
				conifer({ top: 14, bottom: 82, halfWidth: 24, tiers: 3, droop: 4 }),
			),
		],
	],
	larch: [
		[
			line("M50 95V8M32 95H68"),
			line(
				"M50 24L38 34M50 24L62 34M50 40L32 53M50 40L68 53M50 57L26 73M50 57L74 73",
			),
		],
		[
			line("M50 95V16M32 95H68"),
			line("M50 32L36 44M50 32L64 44M50 52L29 68M50 52L71 68"),
		],
	],
	cypress: [
		[trunk(80), shaded("M50 6Q72 44 64 74Q50 88 36 74Q28 44 50 6Z")],
		[
			line("M50 94Q53 72 49 52M50 66L36 50M50 62L66 50M32 95H70"),
			shaded("M12 50Q18 28 50 26Q84 28 88 50Q50 58 12 50Z"),
		],
	],
	snag: [
		[
			line(
				"M50 94V22M50 66L28 44V30M50 54L72 36L74 22M50 38L38 24M28 44L16 40",
			),
		],
		[line("M48 94L52 26M50 70L74 52V38M51 52L30 36L28 24M74 52L86 50")],
	],
	grass: [
		[line("M50 88V34M38 88Q36 62 20 48M62 88Q64 62 80 48")],
		[line("M44 88Q46 60 40 38M56 88Q58 64 74 44M34 88Q32 72 18 64")],
		[line("M34 88L26 58M50 88V50M66 88L74 58")],
		[line("M40 88L32 62M58 88L66 60")],
	],
	tundra: [
		[line("M12 80Q50 66 88 80M38 72V52M60 72V56")],
		[line("M22 78Q48 68 76 78M50 70V50")],
		[line("M20 74H52M44 88H80")],
		[line("M34 80H64")],
	],
	scrub: [
		[line("M16 86Q8 62 30 60Q38 38 58 50Q84 46 84 86")],
		[line("M24 86Q18 60 46 56Q76 54 76 86M50 86V74")],
		[line("M30 86Q28 66 50 64Q70 66 70 86")],
		[line("M38 86L34 68M54 86L60 66")],
	],
	cracks: [],
	cactus: [
		[
			outlined(
				"M42 94V62H32Q20 62 20 50V38Q25 32 30 38V50Q30 53 34 53H42V20Q50 8 58 20V60H66Q70 60 70 56V44Q75 38 80 44V58Q80 70 68 70H58V94Z",
			),
		],
		[
			outlined(
				"M42 94V72H34Q22 72 22 60V52Q27 46 32 52V60Q32 63 35 63H42V28Q50 16 58 28V94Z",
			),
		],
	],
	marsh: [
		[
			line(
				"M50 74V22M42 74Q40 50 30 32M58 74Q60 50 70 32M35 74Q30 60 14 50M65 74Q70 60 86 50",
			),
			line("M2 78H98"),
		],
		[
			line("M46 74V30M37 74Q34 54 22 40M56 74Q58 52 72 38"),
			line("M6 78H82M44 92H100"),
		],
		[line("M4 60H70M34 78H98")],
		[line("M10 70H92")],
	],
}

const isPatch = (kind: TerrainIconKind): kind is PatchKind =>
	kind in style.patchWidth
const isRelief = (kind: TerrainIconKind) => TERRAIN_ICONS.reliefKinds.has(kind)

/** Grows a loose clump from one plant outward, back to front; positions are in plant widths. */
function clump({ count, roll }: ClumpParams): PenPoint[] {
	const plants: PenPoint[] = [[0, 0]]
	for (let tries = 0; tries < 200 && plants.length < count; tries++) {
		const [x, y] = plants[Math.floor(roll() * plants.length)]
		const angle = 2 * Math.PI * roll()
		const next: PenPoint = [
			x + Math.cos(angle) * (0.65 + 0.5 * roll()),
			y + Math.sin(angle) * (0.45 + 0.35 * roll()),
		]
		const clear = plants.every(
			([px, py]) =>
				Math.hypot(next[0] - px, (next[1] - py) * 1.4) >= CLUMP_SPACING,
		)
		if (clear && Math.hypot(next[0], next[1] * 1.5) <= CLUMP_REACH)
			plants.push(next)
	}
	const middle = (axis: 0 | 1) =>
		plants.reduce((sum, plant) => sum + plant[axis], 0) / plants.length
	const [x, y] = [middle(0), middle(1)]
	return plants
		.map((plant): PenPoint => [plant[0] - x, plant[1] - y])
		.sort((a, b) => a[1] - b[1])
}

/** Marks strewn over a ragged patch that thins toward its edge, back to front; positions are in tile widths. */
function patch({ kind, group, roll }: PatchParams): PenPoint[] {
	const gap = PATCH_GAP[kind] / style.patchWidth[kind]
	const turns = [2 * Math.PI * roll(), 2 * Math.PI * roll()]
	const marks: PenPoint[] = []
	for (let tries = 0; tries < PATCH_TRIES; tries++) {
		const angle = 2 * Math.PI * roll()
		const share = Math.sqrt(roll())
		const edge =
			PATCH_REACH[group] *
			(0.72 +
				0.16 * Math.sin(2 * angle + turns[0]) +
				0.12 * Math.sin(5 * angle + turns[1]))
		const x = Math.cos(angle) * share * edge
		const y = Math.sin(angle) * share * edge * PATCH_FLATTENING
		const clear = marks.every(
			([px, py]) => Math.hypot(x - px, (y - py) * 1.35) >= gap,
		)
		if (clear && roll() > share ** 4) marks.push([x, y])
	}
	return marks.sort((a, b) => a[1] - b[1])
}

/** Cracks between plates of dry mud, as paths in glyph units, missing here and there toward the edge of the patch. */
function cracks({ group, roll }: Omit<PatchParams, "kind">): string[] {
	const reach = PATCH_REACH[group] * style.patchWidth.cracks
	const rows = Math.ceil(reach) + 1
	const steps = Array.from({ length: 2 * rows + 1 }, (_, k) => k - rows)
	const jitter = () => PLATE_JITTER * (roll() - 0.5)
	const plates = steps.flatMap((y) =>
		steps.map((x): [number, number] => [
			x + (y % 2 ? 0.5 : 0) + jitter(),
			y + jitter(),
		]),
	)
	const { circumcenters, delaunay } = Delaunay.from(plates).voronoi([
		-2 * rows,
		-2 * rows,
		2 * rows,
		2 * rows,
	])
	const corner = (edge: number): PenPoint => {
		const triangle = 2 * Math.floor(edge / 3)
		return [circumcenters[triangle], circumcenters[triangle + 1]]
	}
	const point = ([x, y]: PenPoint) =>
		`${x * UNITS} ${y * PATCH_FLATTENING * UNITS}`
	return Array.from(delaunay.halfedges).flatMap((other, edge) => {
		if (other < edge) return []
		const [from, to] = [corner(edge), corner(other)]
		const out = Math.hypot(from[0] + to[0], from[1] + to[1]) / (2 * reach)
		return roll() > out ** 3 ? [`M${point(from)}L${point(to)}`] : []
	})
}

function inkFor(kind: TerrainIconKind) {
	if (isRelief(kind)) return style.relief
	if (kind === "marsh") return style.plant
	return isPatch(kind) ? style.ground : style.plant
}

function draw({ context, glyph, kind, pen }: DrawGlyphParams): void {
	const ink = inkFor(kind)
	context.strokeStyle = ink.color
	context.fillStyle = ink.color
	const width = (ink.widthPx * UNITS) / style.sizePx[kind]
	for (const { path, solid, inked, shading } of glyph) {
		const params = { context, roll: pen, width, path }
		if (solid) {
			context.globalCompositeOperation = "destination-out"
			PEN.fill(params)
			context.globalCompositeOperation = "source-over"
			context.globalAlpha = SILHOUETTE_ALPHA
			PEN.fill(params)
			context.globalAlpha = 1
		}
		if (shading) PEN.shade({ ...params, shading, ink: ink.color })
		context.fillStyle = ink.color
		if (inked) PEN.stroke(params)
	}
}

/** Width of a plant tile, in plants. */
function plantsAcross(kind: TerrainIconKind): number {
	return isPatch(kind) ? style.patchWidth[kind] : style.groveWidth
}

function drawTile({ context, kind, row, column }: DrawTileParams): void {
	const glyphs = GLYPHS[kind]
	let salt = 0
	const roll = () =>
		HASH.unit({ seed: PEN_SEED, channel: row * COLUMNS + column, salt: salt++ })
	const place = (x: number, y: number, scale: number) =>
		context.setTransform(
			scale,
			0,
			0,
			scale,
			column * style.tilePx + x,
			row * style.tilePx + y,
		)
	context.save()
	context.setTransform(1, 0, 0, 1, 0, 0)
	context.beginPath()
	context.rect(
		column * style.tilePx,
		row * style.tilePx,
		style.tilePx,
		style.tilePx,
	)
	context.clip()
	if (isRelief(kind)) {
		const scale = style.tilePx / (UNITS + 2 * style.tileMargin)
		place(style.tileMargin * scale, style.tileMargin * scale, scale)
		draw({ context, kind, glyph: glyphs[column % glyphs.length], pen: roll })
	} else {
		const plantPx = style.tilePx / plantsAcross(kind)
		const group =
			GROUPS.find((name) => column < GROUP_COLUMNS[name][1]) ?? "single"
		if (kind === "cracks") {
			place(style.tilePx * 0.5, style.tilePx * 0.5, plantPx / UNITS)
			const glyph = cracks({ group, roll }).map(line)
			draw({ context, kind, glyph, pen: roll })
			context.restore()
			return
		}
		const [fewest, most] = GROUP_PLANTS[group]
		const count = Math.round(fewest + (most - fewest) * roll())
		const plants = isPatch(kind)
			? patch({ kind, group, roll }).map(([x, y]) => [
					x * plantsAcross(kind),
					y * plantsAcross(kind),
				])
			: clump({ count, roll })
		for (const [x, y] of plants) {
			const size = plantPx * (0.85 + 0.3 * roll())
			place(
				style.tilePx * 0.5 + x * plantPx - size / 2,
				style.tilePx * 0.66 + y * plantPx - size * 0.7,
				size / UNITS,
			)
			const glyph = glyphs[Math.floor(roll() * glyphs.length)]
			draw({ context, kind, glyph, pen: roll })
		}
	}
	context.restore()
}

/** Paints in short slices, so the app stays responsive meanwhile. */
async function atlas(): Promise<THREE.CanvasTexture> {
	const canvas = document.createElement("canvas")
	canvas.width = COLUMNS * style.tilePx
	canvas.height = TERRAIN_ICONS.kinds.length * style.tilePx
	const context = canvas.getContext("2d")
	if (context) {
		context.lineJoin = "round"
		context.lineCap = "round"
		let pause = performance.now() + PAINT_SLICE_MS
		for (const [row, kind] of TERRAIN_ICONS.kinds.entries())
			for (let column = 0; column < COLUMNS; column++) {
				drawTile({ context, kind, row, column })
				if (performance.now() < pause) continue
				await new Promise((resolve) => setTimeout(resolve))
				pause = performance.now() + PAINT_SLICE_MS
			}
	}
	const texture = new THREE.CanvasTexture(canvas)
	texture.colorSpace = THREE.SRGBColorSpace
	texture.flipY = false
	return texture
}

/** Atlas column and row of one drawing; `pick` runs from 0 to 1. */
function tile({ kind, group, pick }: TileParams): [number, number] {
	const [from, to] = isRelief(TERRAIN_ICONS.kinds[kind])
		? [0, COLUMNS]
		: GROUP_COLUMNS[GROUPS[group]]
	return [from + Math.floor(pick * (to - from)), kind]
}

/** Width of a drawing's tile on screen. */
function tileWidthPx(kind: number): number {
	const name = TERRAIN_ICONS.kinds[kind]
	return style.sizePx[name] * (isRelief(name) ? 1 : plantsAcross(name))
}

export const TERRAIN_GLYPHS = {
	silhouetteAlpha: SILHOUETTE_ALPHA,
	columns: COLUMNS,
	rows: TERRAIN_ICONS.kinds.length,
	tile,
	tileWidthPx,
	atlas,
}
