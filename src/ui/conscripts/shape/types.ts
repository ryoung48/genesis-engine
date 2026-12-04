import type { SharedRng } from "@/model/shared/random/rng"
import type { GlyphRect } from "@/ui/conscripts/pen/types"
import type { GlyphPoint } from "@/ui/conscripts/types"

export interface ArcParams {
	cx: number
	cy: number
	rx: number
	ry: number
	from: number
	to: number
}

export interface FitParams {
	points: GlyphPoint[]
	box: GlyphRect
}

export interface TurnParams {
	points: GlyphPoint[]
	quarter: number
	mirror: boolean
}

export interface GridPathParams {
	rng: SharedRng
	count: number
}
