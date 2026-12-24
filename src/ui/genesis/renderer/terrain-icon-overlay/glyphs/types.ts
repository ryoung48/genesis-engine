import type { TerrainIconKind } from "@/ui/genesis/shared/terrain-icons/types"

export interface GlyphPart {
	path: string
	/** Hides the icons behind it. */
	solid: boolean
	inked: boolean
	/** Where hatching starts across the shape, from 0 at the left edge; null for none. */
	hatchFrom: number | null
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
	face: string
	creases: string
}

export interface SnowPeakParams {
	peak: PeakParams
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

export interface DrawGlyphParams {
	context: CanvasRenderingContext2D
	glyph: Glyph
	kind: TerrainIconKind
	variant: number
	column: number
	row: number
}
