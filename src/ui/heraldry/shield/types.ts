export type HeraldryContext =
	| CanvasRenderingContext2D
	| OffscreenCanvasRenderingContext2D

export interface ShieldPaintContext {
	ctx: HeraldryContext
	width: number
	height: number
}

export type HeraldryShape = "shield" | "flag"

export interface ShieldRenderParams {
	ctx: HeraldryContext
	width: number
	shape: HeraldryShape
	field: string
	paint: (context: ShieldPaintContext) => void
}
