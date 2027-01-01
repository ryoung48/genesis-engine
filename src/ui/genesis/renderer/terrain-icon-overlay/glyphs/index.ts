import { Delaunay } from "d3-delaunay"
import * as THREE from "three"
import { HASH } from "@/model/shared/random/hash"
import { uiTerrainIcons as style } from "@/ui/components/tokens"
import { CAVE_GLYPHS } from "@/ui/genesis/renderer/terrain-icon-overlay/glyphs/caves"
import { DETAIL_GLYPHS } from "@/ui/genesis/renderer/terrain-icon-overlay/glyphs/detail"
import { HILL_GLYPHS } from "@/ui/genesis/renderer/terrain-icon-overlay/glyphs/hills"
import { LANDFORM_GLYPHS } from "@/ui/genesis/renderer/terrain-icon-overlay/glyphs/landforms"
import { GLYPH_PART } from "@/ui/genesis/renderer/terrain-icon-overlay/glyphs/parts"
import { PEAKS } from "@/ui/genesis/renderer/terrain-icon-overlay/glyphs/peaks"
import type {
	ClumpParams,
	DrawGlyphParams,
	DrawTileParams,
	Glyph,
	GlyphAtlas,
	LandformSlotParams,
	LandformTileParams,
	PaintParams,
	PalmParams,
	PatchKind,
	PatchParams,
	PeakParams,
	SnowPeakParams,
	TileJobsParams,
	TileParams,
} from "@/ui/genesis/renderer/terrain-icon-overlay/glyphs/types"
import { WETLAND_GLYPHS } from "@/ui/genesis/renderer/terrain-icon-overlay/glyphs/wetlands"
import { PEN } from "@/ui/genesis/renderer/terrain-icon-overlay/pen"
import type {
	PenPoint,
	Shading,
} from "@/ui/genesis/renderer/terrain-icon-overlay/pen/types"
import { TERRAIN_ICONS } from "@/ui/genesis/shared/terrain-icons"
import type {
	CaveIconKind,
	HillIconKind,
	LandformIconKind,
	PlantGroup,
	TerrainIconKind,
	WetlandIconKind,
} from "@/ui/genesis/shared/terrain-icons/types"

const UNITS = 100
/** Marks the inside of a drawing, which hides icons behind it without showing. */
const SILHOUETTE_ALPHA = 0.15
const PEN_SEED = 7
const LAYOUT_SEED = 11
const LANDFORM_VARIANTS = 2
/** Closest two plants in a clump stand, and how far it spreads, in plant widths. */
const CLUMP_SPACING = 0.66
const CLUMP_REACH = 1.45
const GROUPS = TERRAIN_ICONS.groups
const isWetland = (kind: TerrainIconKind): kind is WetlandIconKind =>
	TERRAIN_ICONS.wetlandKinds.has(kind)
const isHill = (kind: TerrainIconKind): kind is HillIconKind =>
	TERRAIN_ICONS.hillKinds.has(kind)
/** The kind whose drawing, layout and pen a kind takes from afar: wet ground looks like marsh, and hills alike. */
const afar = (kind: TerrainIconKind): TerrainIconKind => {
	if (isWetland(kind)) return "marsh"
	return isHill(kind) ? "hill" : kind
}
const FAR_KINDS = TERRAIN_ICONS.kinds.filter(
	(kind) => !TERRAIN_ICONS.isLandform(kind) && afar(kind) === kind,
)
const PEAK_KINDS: readonly TerrainIconKind[] = [
	"mountain",
	"snowPeak",
	"volcano",
	"caldera",
]
const NEAR_KINDS = TERRAIN_ICONS.kinds.filter(
	(kind) =>
		!PEAK_KINDS.includes(kind) &&
		!TERRAIN_ICONS.isLandform(kind) &&
		!isWetland(kind) &&
		!isHill(kind) &&
		(DETAIL_GLYPHS.of(kind) || DETAIL_GLYPHS.rocksOn(kind)),
)
/** Wet ground and hills are drawn up close in larger drawings of their own. */
const WET_KINDS = TERRAIN_ICONS.kinds.filter(isWetland)
const HILL_KINDS = TERRAIN_ICONS.kinds.filter(isHill)
const LUSH_KINDS: readonly TerrainIconKind[] = [...WET_KINDS, ...HILL_KINDS]
const LUSH_COLUMNS = 8
/** A peak row below zero reads the peak drawings; one this far below reads the lush ones. */
const LUSH_ROW = -16
const RELIEF_REACH = 0.42
const CLUMP_REACHES: Record<PlantGroup, number> = {
	single: 0.14,
	few: 0.28,
	grove: 0.42,
}
const COLUMNS = 16
const CAVE_DETAIL = 2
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
const NEAR_ROWS =
	NEAR_KINDS.length +
	Math.ceil((TERRAIN_ICONS.landformKinds.length * LANDFORM_VARIANTS) / COLUMNS)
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
const SLIP_FACE: Shading = {
	tone: 0.16,
	from: [0.4, 0],
	to: [0.6, 1],
	lines: { slope: 0.7, gap: 2.2 },
}
/** Share of the ground patches that show rocks up close. */
const ROCKY_SHARE = 0.4
function peak({ ridge, face }: PeakParams): Glyph {
	return [
		GLYPH_PART.silhouette(`${ridge}Z`),
		GLYPH_PART.shadow(face, GLYPH_PART.cliff),
		GLYPH_PART.line(ridge),
	]
}

function snowPeak({ ridge, face, cap }: SnowPeakParams): Glyph {
	return [
		GLYPH_PART.silhouette(`${ridge}Z`),
		GLYPH_PART.shadow(face, GLYPH_PART.cliff),
		GLYPH_PART.line(cap),
		GLYPH_PART.line(ridge),
	]
}

/** A cone that steepens to an open crater, under a plume of smoke. */
function volcano(smoke: string): Glyph {
	const slopes = "M1 80Q20 75 30 58Q36 47 39 36L45 39L52 37L61 36"
	return [
		GLYPH_PART.silhouette(`${slopes}Q65 48 72 59Q82 75 99 80Z`),
		GLYPH_PART.shadow(
			"M52 37L61 36Q65 48 72 59Q80 72 92 78L74 82L48 78Q55 58 52 37Z",
			GLYPH_PART.cliff,
		),
		GLYPH_PART.line(`${slopes}Q65 48 72 59Q82 75 99 80`),
		GLYPH_PART.line("M39 36Q50 30 61 36"),
		GLYPH_PART.line(smoke),
	]
}

function palm({ lean, height }: PalmParams): Glyph {
	const x = 50 + lean
	const y = 94 - height
	const frond = (dx: number, dy: number, lift: number) =>
		`M${x} ${y}Q${x + dx * 0.55} ${y - lift} ${x + dx} ${y + dy}`
	return [
		GLYPH_PART.line(`M50 94Q${50 + lean * 0.2} ${94 - height * 0.5} ${x} ${y}`),
		GLYPH_PART.line(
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
		GLYPH_PART.line("M34 94H68"),
	]
}

type FarKind = Exclude<
	TerrainIconKind,
	| LandformIconKind
	| Exclude<WetlandIconKind, "marsh">
	| Exclude<HillIconKind, "hill">
>

const GLYPHS: Record<FarKind, readonly Glyph[]> = {
	mountain: [
		peak(PEAKS.high),
		peak(PEAKS.low),
		peak(PEAKS.shoulder),
		peak(PEAKS.leaning),
	],
	snowPeak: [snowPeak(PEAKS.highSnow), snowPeak(PEAKS.leaningSnow)],
	volcano: [
		volcano(
			"M47 33Q37 26 44 19Q51 13 43 4M54 33Q65 27 58 19Q54 12 66 6Q70 3 68 0",
		),
		volcano(
			"M46 33Q42 24 52 20Q48 11 60 8Q68 7 70 1M55 33Q58 26 66 27Q66 18 76 18Q84 17 87 10",
		),
	],
	hill: [
		[GLYPH_PART.line("M4 64Q24 36 52 58M40 50Q64 34 97 62M26 76Q46 60 74 76")],
		[
			GLYPH_PART.line("M10 72Q34 44 66 66M50 56Q70 42 94 66"),
			GLYPH_PART.line("M48 53L56 62M78 51L85 60"),
		],
		[GLYPH_PART.line("M4 70Q28 48 54 68M34 54Q58 38 84 56M54 72Q74 56 98 72")],
	],
	dune: [
		[
			GLYPH_PART.shadow(
				"M44 34Q54 46 66 52L78 66L46 70Q30 58 44 34Z",
				SLIP_FACE,
			),
			GLYPH_PART.line("M1 62Q20 56 32 42Q40 30 47 36Q58 50 70 53Q86 58 99 60"),
			GLYPH_PART.line("M44 34Q30 52 46 70M62 78Q74 68 82 70Q90 76 98 77"),
		],
		[
			GLYPH_PART.shadow(
				"M62 12Q74 24 56 36Q42 44 54 56L78 62L90 40Z",
				SLIP_FACE,
			),
			GLYPH_PART.line("M62 12Q76 24 56 36Q40 45 54 55Q70 64 54 86"),
			GLYPH_PART.line("M62 12Q42 18 24 32M56 36Q32 40 8 58M54 55Q36 62 18 78"),
		],
		[
			GLYPH_PART.shadow(
				"M34 40Q44 52 56 54L62 64L34 66Q24 54 34 40Z",
				SLIP_FACE,
			),
			GLYPH_PART.shadow(
				"M72 46Q78 56 90 58L92 66L70 66Q64 56 72 46Z",
				SLIP_FACE,
			),
			GLYPH_PART.line(
				"M2 60Q20 56 30 43Q35 36 40 45Q50 56 60 53Q68 40 74 47Q82 58 99 59",
			),
			GLYPH_PART.line("M34 40Q24 54 36 66M72 46Q64 56 72 66M8 78Q22 70 40 76"),
		],
		[
			GLYPH_PART.line("M4 52Q24 50 38 38Q50 50 74 50M38 38Q30 48 40 56"),
			GLYPH_PART.line("M34 76Q52 72 64 60Q76 72 98 73M64 60Q58 68 66 78"),
		],
	],
	stipple: [[GLYPH_PART.line("M42 50L58 52")]],
	rainforest: [
		[
			GLYPH_PART.line("M45 94Q49 76 46 60M55 94Q52 76 55 60M26 95H78"),
			GLYPH_PART.shaded(
				GLYPH_PART.crown({ x: 50, y: 56, rx: 36, ry: 13, bumps: 8 }),
			),
			GLYPH_PART.shaded(
				GLYPH_PART.crown({ x: 50, y: 30, rx: 27, ry: 17, bumps: 7 }),
			),
		],
		[
			GLYPH_PART.line("M45 94Q49 76 46 56M55 94Q52 76 55 56M26 95H78"),
			GLYPH_PART.shaded(
				GLYPH_PART.crown({ x: 31, y: 52, rx: 22, ry: 15, bumps: 6 }),
			),
			GLYPH_PART.shaded(
				GLYPH_PART.crown({ x: 69, y: 47, rx: 22, ry: 15, bumps: 6 }),
			),
			GLYPH_PART.shaded(
				GLYPH_PART.crown({ x: 50, y: 28, rx: 23, ry: 16, bumps: 7 }),
			),
		],
	],
	palm: [palm({ lean: 7, height: 54 }), palm({ lean: -8, height: 46 })],
	acacia: [
		[
			GLYPH_PART.line("M50 94Q52 72 46 62L26 46M47 64L58 54L76 44M32 95H70"),
			GLYPH_PART.shaded(
				"M6 46Q14 24 48 24Q86 22 95 44Q70 52 50 48Q26 54 6 46Z",
			),
		],
		[
			GLYPH_PART.line("M48 94Q46 72 54 62L74 50M53 64L34 52M30 95H68"),
			GLYPH_PART.shaded("M4 54Q10 38 36 38Q60 38 62 52Q34 60 4 54Z"),
			GLYPH_PART.shaded("M42 40Q50 24 70 24Q92 26 96 40Q68 48 42 40Z"),
		],
	],
	baobab: [
		[
			GLYPH_PART.shaded(
				"M32 94Q38 70 34 48L20 32L38 42L44 24L50 42L62 24L62 42L82 32L66 50Q62 70 70 94Z",
			),
			GLYPH_PART.outlined(
				GLYPH_PART.crown({ x: 20, y: 27, rx: 14, ry: 9, bumps: 5 }),
			),
			GLYPH_PART.outlined(
				GLYPH_PART.crown({ x: 80, y: 27, rx: 14, ry: 9, bumps: 5 }),
			),
			GLYPH_PART.outlined(
				GLYPH_PART.crown({ x: 50, y: 17, rx: 20, ry: 10, bumps: 6 }),
			),
		],
	],
	laurel: [
		[
			GLYPH_PART.trunk(70),
			GLYPH_PART.shaded(
				GLYPH_PART.crown({ x: 50, y: 48, rx: 36, ry: 23, bumps: 7 }),
			),
		],
		[
			GLYPH_PART.trunk(70),
			GLYPH_PART.shaded(
				GLYPH_PART.crown({ x: 33, y: 54, rx: 22, ry: 17, bumps: 6 }),
			),
			GLYPH_PART.shaded(
				GLYPH_PART.crown({ x: 63, y: 46, rx: 26, ry: 21, bumps: 7 }),
			),
		],
	],
	oak: [
		[
			GLYPH_PART.trunk(72),
			GLYPH_PART.shaded(
				GLYPH_PART.crown({ x: 50, y: 44, rx: 30, ry: 29, bumps: 7 }),
			),
		],
		[
			GLYPH_PART.trunk(72),
			GLYPH_PART.shaded(
				GLYPH_PART.crown({ x: 50, y: 46, rx: 27, ry: 27, bumps: 6 }),
			),
		],
	],
	redwood: [
		[
			GLYPH_PART.trunk(82),
			GLYPH_PART.shaded(
				GLYPH_PART.conifer({
					top: 2,
					bottom: 82,
					halfWidth: 24,
					tiers: 4,
					droop: 3,
				}),
			),
		],
		[
			GLYPH_PART.trunk(74),
			GLYPH_PART.shaded(
				GLYPH_PART.conifer({
					top: 2,
					bottom: 74,
					halfWidth: 20,
					tiers: 4,
					droop: 3,
				}),
			),
		],
	],
	spruce: [
		[
			GLYPH_PART.trunk(82),
			GLYPH_PART.shaded(
				GLYPH_PART.conifer({
					top: 8,
					bottom: 82,
					halfWidth: 27,
					tiers: 3,
					droop: 4,
				}),
			),
		],
		[
			GLYPH_PART.trunk(82),
			GLYPH_PART.shaded(
				GLYPH_PART.conifer({
					top: 14,
					bottom: 82,
					halfWidth: 24,
					tiers: 3,
					droop: 4,
				}),
			),
		],
	],
	larch: [
		[
			GLYPH_PART.line("M50 95V8M32 95H68"),
			GLYPH_PART.line(
				"M50 24L38 34M50 24L62 34M50 40L32 53M50 40L68 53M50 57L26 73M50 57L74 73",
			),
		],
		[
			GLYPH_PART.line("M50 95V16M32 95H68"),
			GLYPH_PART.line("M50 32L36 44M50 32L64 44M50 52L29 68M50 52L71 68"),
		],
	],
	cypress: [
		[
			GLYPH_PART.trunk(80),
			GLYPH_PART.shaded("M50 6Q72 44 64 74Q50 88 36 74Q28 44 50 6Z"),
		],
		[
			GLYPH_PART.line("M50 94Q53 72 49 52M50 66L36 50M50 62L66 50M32 95H70"),
			GLYPH_PART.shaded("M12 50Q18 28 50 26Q84 28 88 50Q50 58 12 50Z"),
		],
	],
	snag: [
		[
			GLYPH_PART.line(
				"M50 94V22M50 66L28 44V30M50 54L72 36L74 22M50 38L38 24M28 44L16 40",
			),
		],
		[
			GLYPH_PART.line(
				"M48 94L52 26M50 70L74 52V38M51 52L30 36L28 24M74 52L86 50",
			),
		],
	],
	grass: [
		[GLYPH_PART.line("M50 88V34M38 88Q36 62 20 48M62 88Q64 62 80 48")],
		[GLYPH_PART.line("M44 88Q46 60 40 38M56 88Q58 64 74 44M34 88Q32 72 18 64")],
		[GLYPH_PART.line("M34 88L26 58M50 88V50M66 88L74 58")],
		[GLYPH_PART.line("M40 88L32 62M58 88L66 60")],
	],
	tundra: [
		[GLYPH_PART.line("M12 80Q50 66 88 80M38 72V52M60 72V56")],
		[GLYPH_PART.line("M22 78Q48 68 76 78M50 70V50")],
		[GLYPH_PART.line("M20 74H52M44 88H80")],
		[GLYPH_PART.line("M34 80H64")],
	],
	scrub: [
		[GLYPH_PART.line("M16 86Q8 62 30 60Q38 38 58 50Q84 46 84 86")],
		[GLYPH_PART.line("M24 86Q18 60 46 56Q76 54 76 86M50 86V74")],
		[GLYPH_PART.line("M30 86Q28 66 50 64Q70 66 70 86")],
		[GLYPH_PART.line("M38 86L34 68M54 86L60 66")],
	],
	cracks: [],
	cactus: [
		[
			GLYPH_PART.outlined(
				"M42 94V62H32Q20 62 20 50V38Q25 32 30 38V50Q30 53 34 53H42V20Q50 8 58 20V60H66Q70 60 70 56V44Q75 38 80 44V58Q80 70 68 70H58V94Z",
			),
		],
		[
			GLYPH_PART.outlined(
				"M42 94V72H34Q22 72 22 60V52Q27 46 32 52V60Q32 63 35 63H42V28Q50 16 58 28V94Z",
			),
		],
	],
	marsh: [
		[
			GLYPH_PART.line(
				"M50 74V22M42 74Q40 50 30 32M58 74Q60 50 70 32M35 74Q30 60 14 50M65 74Q70 60 86 50",
			),
			GLYPH_PART.line("M2 78H98"),
		],
		[
			GLYPH_PART.line("M46 74V30M37 74Q34 54 22 40M56 74Q58 52 72 38"),
			GLYPH_PART.line("M6 78H82M44 92H100"),
		],
		[GLYPH_PART.line("M4 60H70M34 78H98")],
		[GLYPH_PART.line("M10 70H92")],
	],
}

const isPatch = (kind: TerrainIconKind): kind is PatchKind =>
	afar(kind) in style.patchWidth
const isCave = (kind: LandformIconKind): kind is CaveIconKind =>
	TERRAIN_ICONS.caveKinds.has(kind)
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
	if (isWetland(kind)) return style.plant
	return isPatch(kind) ? style.ground : style.plant
}

function draw({ context, glyph, kind, sizePx, pen }: DrawGlyphParams): void {
	const ink = inkFor(kind)
	context.strokeStyle = ink.color
	context.fillStyle = ink.color
	const width = (ink.widthPx * UNITS) / sizePx
	for (const { path, solid, inked, shading, weight } of glyph) {
		const params = {
			context,
			roll: pen,
			width: width * weight,
			shake: weight,
			path,
		}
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
	return isPatch(kind)
		? style.patchWidth[afar(kind) as PatchKind]
		: style.groveWidth
}

function drawTile({
	context,
	kind,
	column,
	left,
	top,
	tilePx,
	detail,
}: DrawTileParams): void {
	const near = detail ? DETAIL_GLYPHS.of(kind) : null
	if (TERRAIN_ICONS.isLandform(kind)) return
	const glyphs = near ?? GLYPHS[afar(kind) as FarKind]
	const channel = TERRAIN_ICONS.kinds.indexOf(afar(kind)) * COLUMNS + column
	const rolls = (seed: number) => {
		let salt = 0
		return () => HASH.unit({ seed, channel, salt: salt++ })
	}
	// The layout rolls alone, so a plant stands in the same place with and without detail.
	const roll = rolls(LAYOUT_SEED)
	const pen = rolls(PEN_SEED)
	const place = (x: number, y: number, scale: number) =>
		context.setTransform(scale, 0, 0, scale, left + x, top + y)
	context.save()
	context.setTransform(1, 0, 0, 1, 0, 0)
	context.beginPath()
	context.rect(left, top, tilePx, tilePx)
	context.clip()
	if (isRelief(kind)) {
		const scale = tilePx / (UNITS + 2 * style.tileMargin)
		place(style.tileMargin * scale, style.tileMargin * scale, scale)
		const glyph = glyphs[column % glyphs.length]
		draw({ context, kind, glyph, sizePx: style.sizePx[kind], pen })
	} else {
		const plantPx = tilePx / plantsAcross(kind)
		const group =
			GROUPS.find((name) => column < GROUP_COLUMNS[name][1]) ?? "single"
		if (kind === "cracks") {
			place(tilePx * 0.5, tilePx * 0.5, plantPx / UNITS)
			const glyph = cracks({ group, roll }).map(GLYPH_PART.line)
			draw({ context, kind, glyph, sizePx: style.sizePx[kind], pen })
			context.restore()
			return
		}
		const [fewest, most] = GROUP_PLANTS[group]
		const count = Math.round(fewest + (most - fewest) * roll())
		const plants = isPatch(kind)
			? patch({
					kind: afar(kind) as Exclude<PatchKind, "cracks">,
					group,
					roll,
				}).map(([x, y]) => [x * plantsAcross(kind), y * plantsAcross(kind)])
			: clump({ count, roll })
		for (const [x, y] of plants) {
			const size = plantPx * (0.85 + 0.3 * roll())
			place(
				tilePx * 0.5 + x * plantPx - size / 2,
				tilePx * 0.66 + y * plantPx - size * 0.7,
				size / UNITS,
			)
			const glyph = glyphs[Math.floor(roll() * glyphs.length)]
			draw({ context, kind, glyph, sizePx: style.sizePx[kind], pen })
		}
		const rocks = detail ? DETAIL_GLYPHS.rocksOn(kind) : null
		if (rocks && group !== "single" && roll() < ROCKY_SHARE) {
			const size = (plantPx * style.rockPx) / style.sizePx[kind]
			place(
				tilePx * 0.5 + (roll() - 0.5) * plantPx * 2 - size / 2,
				tilePx * 0.66 - size * 0.7,
				size / UNITS,
			)
			const glyph = rocks[Math.floor(roll() * rocks.length)]
			draw({ context, kind, glyph, sizePx: style.rockPx, pen })
		}
	}
	context.restore()
}

function drawLandform({
	context,
	kind,
	variant,
	left,
	top,
}: LandformTileParams) {
	let salt = 0
	const pen = () =>
		HASH.unit({ seed: PEN_SEED, channel: variant, salt: salt++ })
	const scale = style.nearTilePx / (UNITS + 2 * style.tileMargin)
	context.save()
	context.setTransform(
		scale,
		0,
		0,
		scale,
		left + style.tileMargin * scale,
		top + style.tileMargin * scale,
	)
	const glyphs = isCave(kind) ? CAVE_GLYPHS[kind] : LANDFORM_GLYPHS[kind]
	const glyph = glyphs[variant % glyphs.length]
	// Caves are shown small, so they take the finer line of a larger drawing.
	const sizePx = style.sizePx[kind] * (isCave(kind) ? CAVE_DETAIL : 1)
	draw({ context, kind, glyph, sizePx, pen })
	context.restore()
}

/** Column and row of a landform drawing in the close-up atlas. */
function landformSlot({ kind, variant }: LandformSlotParams): [number, number] {
	const slot =
		TERRAIN_ICONS.landformKinds.indexOf(kind) * LANDFORM_VARIANTS + variant
	return [slot % COLUMNS, NEAR_KINDS.length + Math.floor(slot / COLUMNS)]
}

/** Paints in short slices, so the app stays responsive meanwhile. */
async function paint({ rows, columns, tilePx, jobs }: PaintParams) {
	const canvas = document.createElement("canvas")
	canvas.width = columns * tilePx
	canvas.height = rows * tilePx
	const context = canvas.getContext("2d")
	if (context) {
		context.lineJoin = "round"
		context.lineCap = "round"
		let pause = performance.now() + PAINT_SLICE_MS
		for (const job of jobs) {
			job(context)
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

function tileJobs({ kinds, tilePx, detail }: TileJobsParams) {
	return kinds.flatMap((kind, row) =>
		Array.from(
			{ length: COLUMNS },
			(_, column) => (context: CanvasRenderingContext2D) =>
				drawTile({
					context,
					kind,
					column,
					left: column * tilePx,
					top: row * tilePx,
					tilePx,
					detail,
				}),
		),
	)
}

/** Peaks stand far larger up close, so they are drawn again at that size, with lines to suit. */
function peakJobs() {
	const { peakTilePx, peakColumns, peakLinePx, closeSwell } = style
	return PEAK_KINDS.flatMap((kind, row) =>
		Array.from(
			{ length: peakColumns },
			(_, column) => (context: CanvasRenderingContext2D) => {
				const glyphs = TERRAIN_ICONS.isLandform(kind)
					? LANDFORM_GLYPHS[kind as Exclude<LandformIconKind, CaveIconKind>]
					: (DETAIL_GLYPHS.of(kind) ?? GLYPHS[kind as FarKind])
				const channel = TERRAIN_ICONS.kinds.indexOf(kind) * COLUMNS + column
				let salt = 0
				const pen = () => HASH.unit({ seed: PEN_SEED, channel, salt: salt++ })
				const scale = peakTilePx / (UNITS + 2 * style.tileMargin)
				const margin = style.tileMargin * scale
				context.save()
				context.setTransform(
					scale,
					0,
					0,
					scale,
					column * peakTilePx + margin,
					row * peakTilePx + margin,
				)
				const sizePx =
					(style.sizePx[kind] *
						closeSwell.peak *
						style.maxGrowth *
						0.6 *
						inkFor(kind).widthPx) /
					peakLinePx
				const glyph = glyphs[column % glyphs.length]
				draw({ context, kind, glyph, sizePx, pen })
				context.restore()
			},
		),
	)
}

/** The drawings seen from afar, and the fuller ones and landforms that show up close. */
async function atlas(): Promise<GlyphAtlas> {
	const far = await paint({
		rows: FAR_KINDS.length,
		columns: COLUMNS,
		tilePx: style.tilePx,
		jobs: tileJobs({ kinds: FAR_KINDS, tilePx: style.tilePx, detail: false }),
	})
	const landforms = TERRAIN_ICONS.landformKinds.flatMap((kind) =>
		Array.from(
			{ length: LANDFORM_VARIANTS },
			(_, variant) => (context: CanvasRenderingContext2D) => {
				const [column, row] = landformSlot({ kind, variant })
				drawLandform({
					context,
					kind,
					variant,
					left: column * style.nearTilePx,
					top: row * style.nearTilePx,
				})
			},
		),
	)
	const near = await paint({
		rows: NEAR_ROWS,
		columns: COLUMNS,
		tilePx: style.nearTilePx,
		jobs: [
			...tileJobs({
				kinds: NEAR_KINDS,
				tilePx: style.nearTilePx,
				detail: true,
			}),
			...landforms,
		],
	})
	const peaks = await paint({
		rows: PEAK_KINDS.length,
		columns: style.peakColumns,
		tilePx: style.peakTilePx,
		jobs: peakJobs(),
	})
	const lush = await paint({
		rows: LUSH_KINDS.length,
		columns: LUSH_COLUMNS,
		tilePx: style.lushTilePx,
		jobs: [...wetJobs(), ...hillJobs()],
	})
	return { far, near, peaks, lush }
}

/** A few large plants standing in water, the kind's own first. */
function wetJobs() {
	const { lushTilePx, wetPlantsAcross } = style
	return WET_KINDS.flatMap((kind, row) =>
		Array.from(
			{ length: LUSH_COLUMNS },
			(_, column) => (context: CanvasRenderingContext2D) => {
				const glyphs = WETLAND_GLYPHS[kind]
				const channel = TERRAIN_ICONS.kinds.indexOf(kind) * COLUMNS + column
				const rolls = (seed: number) => {
					let salt = 0
					return () => HASH.unit({ seed, channel, salt: salt++ })
				}
				const roll = rolls(LAYOUT_SEED)
				const pen = rolls(PEN_SEED)
				const plantPx = lushTilePx / wetPlantsAcross
				context.save()
				context.setTransform(1, 0, 0, 1, 0, 0)
				context.beginPath()
				context.rect(
					column * lushTilePx,
					row * lushTilePx,
					lushTilePx,
					lushTilePx,
				)
				context.clip()
				const plants = clump({ count: 5 + (column % 4), roll })
				plants.forEach(([x, y], i) => {
					const size = plantPx * (0.85 + 0.3 * roll())
					const scale = size / UNITS
					context.setTransform(
						scale,
						0,
						0,
						scale,
						(column + 0.5) * lushTilePx + x * plantPx - size / 2,
						(row + 0.66) * lushTilePx + y * plantPx - size * 0.7,
					)
					const pick = (column + i) % glyphs.length
					const sizePx =
						(style.sizePx[kind] * style.patchWidth.marsh) / wetPlantsAcross
					draw({ context, kind, glyph: glyphs[pick], sizePx, pen })
				})
				context.restore()
			},
		),
	)
}

/** Each hill with what covers it, drawn large enough to show it. */
function hillJobs() {
	const { lushTilePx, hillDetail } = style
	const scale = lushTilePx / (UNITS + 2 * style.tileMargin)
	return HILL_KINDS.flatMap((kind, row) =>
		Array.from(
			{ length: LUSH_COLUMNS },
			(_, column) => (context: CanvasRenderingContext2D) => {
				const glyphs = HILL_GLYPHS[kind]
				const channel = TERRAIN_ICONS.kinds.indexOf(kind) * COLUMNS + column
				let salt = 0
				const pen = () => HASH.unit({ seed: PEN_SEED, channel, salt: salt++ })
				context.save()
				context.setTransform(
					scale,
					0,
					0,
					scale,
					column * lushTilePx + style.tileMargin * scale,
					(WET_KINDS.length + row) * lushTilePx + style.tileMargin * scale,
				)
				const glyph = glyphs[column % glyphs.length]
				const sizePx = style.sizePx[kind] * hillDetail
				draw({ context, kind, glyph, sizePx, pen })
				context.restore()
			},
		),
	)
}

/** Where one icon's drawings sit: column and row far away, then up close. A column of -1 means there is none. */
function tile({
	kind,
	group,
	pick,
	closeOnly,
}: TileParams): [number, number, number, number] {
	const name = TERRAIN_ICONS.kinds[kind]
	if (TERRAIN_ICONS.isLandform(name)) {
		const variant = Math.floor(pick * LANDFORM_VARIANTS)
		const peak = PEAK_KINDS.indexOf(name)
		if (peak >= 0) return [-1, 0, variant, -1 - peak]
		return [-1, 0, ...landformSlot({ kind: name, variant })]
	}
	const [from, to] = isRelief(name)
		? [0, COLUMNS]
		: GROUP_COLUMNS[GROUPS[group]]
	const column = from + Math.floor(pick * (to - from))
	const row = FAR_KINDS.indexOf(afar(name))
	// A row below zero reads from the peak drawings.
	const peak = PEAK_KINDS.indexOf(name)
	if (peak >= 0) return [column, row, column % style.peakColumns, -1 - peak]
	if (LUSH_KINDS.includes(name))
		return [
			closeOnly ? -1 : column,
			row,
			column % LUSH_COLUMNS,
			LUSH_ROW - LUSH_KINDS.indexOf(name),
		]
	const near = NEAR_KINDS.indexOf(name)
	return [closeOnly ? -1 : column, row, near < 0 ? -1 : column, near]
}

/** Width of a drawing's tile on screen. */
function tileWidthPx(kind: number): number {
	const name = TERRAIN_ICONS.kinds[kind]
	return style.sizePx[name] * (isRelief(name) ? 1 : plantsAcross(name))
}

/** How far a drawing spreads from the middle of its tile, as a share of the tile's width. */
function reach({ kind, group }: Pick<TileParams, "kind" | "group">): number {
	const name = TERRAIN_ICONS.kinds[kind]
	if (isRelief(name)) return RELIEF_REACH
	return (isPatch(name) ? PATCH_REACH : CLUMP_REACHES)[GROUPS[group]]
}

export const TERRAIN_GLYPHS = {
	reach,
	silhouetteAlpha: SILHOUETTE_ALPHA,
	farGrid: [COLUMNS, FAR_KINDS.length],
	nearGrid: [COLUMNS, NEAR_ROWS],
	peakGrid: [style.peakColumns, PEAK_KINDS.length],
	lushGrid: [LUSH_COLUMNS, LUSH_KINDS.length],
	lushRow: LUSH_ROW,
	tile,
	tileWidthPx,
	atlas,
}
