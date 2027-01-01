import type * as THREE from "three"
import type { Era } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/eras/types"
import type {
	HouseKind,
	StallKind,
} from "@/ui/genesis/renderer/settlement-sprawl/layout/types"
import type { SettlementStyle } from "@/ui/genesis/shared/settlement-styles/types"

export interface HouseGlyph {
	/** Filled with paper and outlined. */
	walls: string
	/** Filled with the roof's tone and outlined. */
	roof: string
	/** Fine lines added where there is room. */
	details: string
	/** The finest lines, for shade on roofs and furrows in fields. */
	hatch: string
}

/** One piece of a drawing; later pieces stand in front of earlier ones. */
export interface GlyphPart {
	path: string
	fill: "paper" | "roof" | "ink" | "none"
	width: number
}

export type Glyph = readonly GlyphPart[]

/** The ordinary houses of a style. */
export interface HomeGlyphs {
	small: Glyph
	long: Glyph
	tall: Glyph
	row: Glyph
}

/** The large buildings of a style. */
export interface LandmarkGlyphs {
	shrine: Glyph
	temple: Glyph
	palace: Glyph
	tower: Glyph
}

/** What stands along a wall: its towers, those at the water or beside gates, and the gates. */
export interface RampartGlyphs {
	turret: Glyph
	spire: Glyph
	gate: Glyph
}

/** What lies and stands in the harbours of a style. */
export interface HarbourGlyphs {
	ship: Glyph
	skiff: Glyph
	beacon: Glyph
}

export interface TileParams {
	era: Era
	style: SettlementStyle
	kind: HouseKind
}

export interface StallParams {
	look: SettlementStyle
	kind: StallKind
}

export interface PenParams {
	glyph: Glyph
	/** Against the width that the drawing was made with. */
	pen: number
}

export interface Sheet {
	context: CanvasRenderingContext2D
	texture: THREE.CanvasTexture
}

/** All that a style builds and sails, for styles kept in a file of their own. */
export interface StyleGlyphs {
	homes: HomeGlyphs
	landmarks: LandmarkGlyphs
	ramparts: RampartGlyphs
	harbour: HarbourGlyphs
	barge: Glyph
}
