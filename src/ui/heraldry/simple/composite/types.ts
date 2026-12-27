import type { HeraldryContext } from "@/ui/heraldry/shield/types"
import type { FlagCircle, FlagDesign } from "@/ui/heraldry/simple/types"

export interface CompositePaintParams {
	ctx: HeraldryContext
	design: FlagDesign
	width: number
	height: number
	centerY: number
	circle: (params: FlagCircle) => void
}
