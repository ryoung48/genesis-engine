import type { uiTerrainIcons } from "@/ui/components/tokens"
import type { TerrainIconKind } from "@/ui/genesis/shared/terrain-icons/types"

export type GlyphFill = keyof typeof uiTerrainIcons.fills

export interface GlyphPart {
	path: string
	fill: GlyphFill | null
	inked: boolean
}

export type Glyph = readonly GlyphPart[]

export interface CrownParams {
	x: number
	y: number
	rx: number
	ry: number
	bumps: number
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
	column: number
	row: number
}
