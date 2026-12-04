import type { SharedRng } from "@/model/shared/random/rng"
import type { GlyphRect } from "@/ui/conscripts/pen/types"
import type { GlyphPoint } from "@/ui/conscripts/types"

export type SyllabicShape = GlyphPoint[][]

export interface Orientation {
	quarter: number
	mirror: boolean
}

export interface OrientParams {
	shape: SyllabicShape
	orientation: Orientation
}

export interface BaseParams {
	rng: SharedRng
	curveChance: number
}

export interface GlyphOfParams {
	shape: SyllabicShape
	box: GlyphRect
}
