import type { HeraldryContext } from "@/ui/heraldry/shield/types"
import type { FlagDesign } from "@/ui/heraldry/simple/types"

export interface TraditionalPaintParams {
	ctx: HeraldryContext
	design: FlagDesign
	width: number
	height: number
	centerY: number
}

export interface ChevronPaintParams {
	ctx: HeraldryContext
	apex: number
	thickness: number
}
