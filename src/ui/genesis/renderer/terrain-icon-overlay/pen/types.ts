export type PenPoint = readonly [number, number]

export interface PenStyle {
	context: CanvasRenderingContext2D
	/** Rolls the unevenness; the same roll sequence gives the same drawing. */
	roll: () => number
	/** Nominal line width in glyph units. */
	width: number
}

export interface PenPathParams extends PenStyle {
	path: string
}

export interface PenLineParams extends PenStyle {
	points: readonly PenPoint[]
}

export interface HatchParams extends PenPathParams {
	/** Hatching starts this far across the shape, 0 at its left edge. */
	from: number
}
