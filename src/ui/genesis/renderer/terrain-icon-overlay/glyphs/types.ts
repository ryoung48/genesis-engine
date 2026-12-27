import type { uiTerrainIcons } from "@/ui/components/tokens"
import type { Shading } from "@/ui/genesis/renderer/terrain-icon-overlay/pen/types"
import type {
	PlantGroup,
	TerrainIconKind,
} from "@/ui/genesis/shared/terrain-icons/types"

export interface GlyphPart {
	path: string
	/** Hides the icons behind it. */
	solid: boolean
	inked: boolean
	shading: Shading | null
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

export interface MesaParams {
	/** Points along the cliffs and the cap, from the left foot to the right one. */
	rim: string
	face: string
	strata: string
	/** Left and right end of the rubble skirt, and its height. */
	foot: readonly [left: number, right: number, y: number]
}

export interface CrescentParams {
	x: number
	y: number
	size: number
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
	/** Rolls the unevenness of the lines. */
	pen: () => number
}

export interface DrawTileParams {
	context: CanvasRenderingContext2D
	kind: TerrainIconKind
	row: number
	column: number
}

export interface TileParams {
	kind: number
	group: number
	pick: number
}
