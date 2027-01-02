export type PenPoint = readonly [number, number]

export interface PenStyle {
	context: CanvasRenderingContext2D
	/** Rolls the unevenness; the same roll sequence gives the same drawing. */
	roll: () => number
	/** Nominal line width in glyph units. */
	width: number
	/** How unsteady the hand is: 1 for terrain, 0 for ruled lines. */
	shake: number
}

export interface PenPathParams extends PenStyle {
	path: string
}

export interface PenLineParams extends PenStyle {
	points: readonly PenPoint[]
}

export interface Shading {
	/** Strength of the tone at its densest, 0 to 1. */
	tone: number
	/** Where the tone is densest and where it is gone, as fractions of the shape's box. */
	from: PenPoint
	to: PenPoint
	/** Fall of the lines per unit across, and the gap between them in line widths. */
	lines: { slope: number; gap: number } | null
}

export interface ShadeParams extends PenPathParams {
	shading: Shading
	/** Six-digit hex colour of the tone. */
	ink: string
}

export interface PenBodyParams extends PenPathParams {
	part: "paper" | "roof" | "door" | "none"
	ink: string
	/** Colour of a solid inside. */
	backing: string
}
