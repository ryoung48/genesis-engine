import type { SharedRng } from "@/model/shared/random/rng"
import type { FlowDirection } from "@/ui/conscripts/glyph/types"
import type { BrushPen } from "@/ui/conscripts/pen/types"

export type GeometricPrimitive =
	| "circle"
	| "dot"
	| "square"
	| "triangle"
	| "vbar"
	| "hbar"
	| "cross"
	| "saltire"
	| "twoDots"
	| "threeDots"
	| "smallRing"

export interface GeometricHand {
	height: number
	direction: FlowDirection
	primitiveWeights: number[]
	pen: BrushPen
}

export interface GeometricParams {
	rng: SharedRng
	hand: GeometricHand
}
