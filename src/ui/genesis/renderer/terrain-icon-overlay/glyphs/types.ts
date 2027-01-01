import type { uiTerrainIcons } from "@/ui/components/tokens"
import type { Shading } from "@/ui/genesis/renderer/terrain-icon-overlay/pen/types"
import type {
	LandformIconKind,
	PlantGroup,
	TerrainIconKind,
} from "@/ui/genesis/shared/terrain-icons/types"

export interface GlyphPart {
	path: string
	/** Hides the icons behind it. */
	solid: boolean
	inked: boolean
	shading: Shading | null
	/** Thickness of its lines, against the usual pen. */
	weight: number
}

export type Glyph = readonly GlyphPart[]

export interface CrownParams {
	x: number
	y: number
	rx: number
	ry: number
	bumps: number
}

export interface PeakParams {
	ridge: string
	/** Shaded side, from the summit down. */
	face: string
}

export interface SnowPeakParams extends PeakParams {
	/** Lower edge of the snow; the shading starts below it. */
	cap: string
}

export interface ConiferParams {
	top: number
	bottom: number
	halfWidth: number
	tiers: number
	droop: number
}

export interface PalmParams {
	lean: number
	height: number
}

export interface ClumpParams {
	count: number
	roll: () => number
}

export type PatchKind = keyof typeof uiTerrainIcons.patchWidth

export interface PatchParams {
	kind: Exclude<PatchKind, "cracks">
	group: PlantGroup
	roll: () => number
}

export interface DrawGlyphParams {
	context: CanvasRenderingContext2D
	glyph: Glyph
	kind: TerrainIconKind
	/** Width on screen of one drawing, which sets how thick its lines are. */
	sizePx: number
	/** Rolls the unevenness of the lines. */
	pen: () => number
}

export interface DrawTileParams {
	context: CanvasRenderingContext2D
	kind: TerrainIconKind
	column: number
	left: number
	top: number
	tilePx: number
}

export interface LandformSlotParams {
	kind: LandformIconKind
	variant: number
}

export interface LandformTileParams extends LandformSlotParams {
	context: CanvasRenderingContext2D
	left: number
	top: number
}

export interface SheetLayout {
	rows: number
	columns: number
	tilePx: number
	jobs: () => readonly ((context: CanvasRenderingContext2D) => void)[]
}

export interface TileJobsParams {
	kinds: readonly TerrainIconKind[]
	tilePx: number
}

export type GlyphSheet = "far" | "near" | "peaks" | "lush"

export interface TileParams {
	kind: number
	group: number
	pick: number
}

/** The foot of a tree, in glyph units. */
export type Stand = readonly [number, number]

/** Part of a hill, and the trees that stand on it. */
export interface HillLayer {
	ground: Glyph
	tree: "oak" | "spruce" | null
	stands: readonly Stand[]
}
