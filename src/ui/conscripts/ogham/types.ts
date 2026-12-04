import type { Glyph } from "@/ui/conscripts/glyph/types"
import type { BrushPen } from "@/ui/conscripts/pen/types"

export type NotchGroup = "above" | "below" | "slant" | "through" | "vowel"

export interface OghamHand {
	gap: number
	length: number
	slant: number
	vowelDots: boolean
	feathered: boolean
	pen: BrushPen
}

export interface NotchParams {
	group: NotchGroup
	count: number
	hand: OghamHand
}

export interface StemParams {
	glyph: Glyph
	hand: OghamHand
}
