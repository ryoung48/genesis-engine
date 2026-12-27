import type { HeraldryContext } from "@/ui/heraldry/shield/types"
import type { FlagDesign } from "@/ui/heraldry/simple/types"

export interface OrnamentalPaintParams {
	ctx: HeraldryContext
	design: FlagDesign
	width: number
	height: number
	centerY: number
}

export interface StrandParams {
	ctx: HeraldryContext
	color: string
	phase: 1 | -1
	gap: string
}
