import type { HeraldryContext, HeraldryShape } from "@/ui/heraldry/shield/types"

export interface HeraldryArms {
	name: string
	hue: number | null
	parchment: boolean
	shape: HeraldryShape
}

export interface DrawArmsParams {
	ctx: HeraldryContext
	arms: HeraldryArms
}
