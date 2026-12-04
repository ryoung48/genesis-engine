import type { GlyphPoint } from "@/ui/conscripts/types"

export type StrokeProfile =
	| "even"
	| "press"
	| "taperEnd"
	| "flare"
	| "hook"
	| "dot"
	| "blade"
	| "spike"

export interface PenStroke {
	points: GlyphPoint[]
	smooth: boolean
	profile: StrokeProfile
	weight: number
}

export interface BrushPen {
	kind: "brush"
	weight: number
	contrast: number
	angle: number
}

export interface NibPen {
	kind: "nib"
	width: number
	angle: number
	hairline: number
}

export type PenSpec = BrushPen | NibPen

export interface GlyphRect {
	x: number
	y: number
	width: number
	height: number
}

export type GlyphFrame = "fit" | GlyphRect

export interface PenDrawParams {
	strokes: PenStroke[]
	pen: PenSpec
	frame: GlyphFrame
}

export interface SplineAxisParams {
	a: number
	b: number
	c: number
	d: number
	t: number
}

export interface PressureParams {
	profile: StrokeProfile
	t: number
}

export interface BrushStrokeParams {
	stroke: PenStroke
	pen: BrushPen
}

export interface NibStrokeParams {
	stroke: PenStroke
	pen: NibPen
}

export interface CircleParams {
	center: GlyphPoint
	radius: number
}

export interface Bounds {
	minX: number
	minY: number
	maxX: number
	maxY: number
}

export interface PenShapes {
	polygons: GlyphPoint[][]
	circles: CircleParams[]
}

export interface ViewBoxParams {
	shapes: PenShapes
	frame: GlyphFrame
}

export interface PenMeasureParams {
	strokes: PenStroke[]
	pen: PenSpec
}
