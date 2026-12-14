import type { HeraldryShape } from "@/ui/heraldry/shield/types"

export interface NationHueParams {
	colors: Float32Array | null
	index: number
}

export interface NationArmsParams {
	name: string
	hue: number | null
	shape: HeraldryShape
	width: number
}
