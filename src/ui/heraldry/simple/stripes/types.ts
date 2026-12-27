import type { HeraldryContext } from "@/ui/heraldry/shield/types"
export interface StripeDrawParams {
	ctx: HeraldryContext
	orientation: "horizontal" | "vertical" | "diagonal"
	count: number
	x: number
	y: number
	width: number
	height: number
}
