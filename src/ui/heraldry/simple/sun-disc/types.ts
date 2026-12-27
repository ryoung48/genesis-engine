import type { HeraldryContext } from "@/ui/heraldry/shield/types"
import type { FlagDesign } from "@/ui/heraldry/simple/types"

export interface SunDiscPaintParams {
	ctx: HeraldryContext
	design: FlagDesign
	width: number
	height: number
	centerY: number
}

export interface PolarParams {
	angle: number
	radius: number
}
