import type { SharedRng } from "@/model/shared/random/rng"
import type { Glyph } from "@/ui/conscripts/glyph/types"
import type { NibPen } from "@/ui/conscripts/pen/types"

export type AbugidaBody = "loop" | "curl" | "hook" | "zig" | "cup" | "knot"

export type AbugidaModifier = "none" | "bar" | "nukta"

export type VowelSign = "aa" | "i" | "e" | "u" | "o" | "ai"

export interface AbugidaHand {
	width: number
	headline: boolean
	stemChance: number
	bodyWeights: number[]
	signs: VowelSign[]
	pen: NibPen
}

export interface AbugidaParams {
	rng: SharedRng
	hand: AbugidaHand
}

export interface BodyParams {
	body: AbugidaBody
	width: number
}

export interface WithSignParams {
	glyph: Glyph
	sign: VowelSign
}

export interface WithHeadlineParams {
	glyph: Glyph
	hand: AbugidaHand
}
