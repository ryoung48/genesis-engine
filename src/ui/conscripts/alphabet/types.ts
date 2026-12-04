import type { SharedRng } from "@/model/shared/random/rng"
import type { FlowDirection } from "@/ui/conscripts/glyph/types"
import type { PenSpec } from "@/ui/conscripts/pen/types"
import type { GlyphPoint } from "@/ui/conscripts/types"

export type LetterFeature =
	| "stemL"
	| "stemC"
	| "stemR"
	| "barT"
	| "barM"
	| "barB"
	| "diagD"
	| "diagU"
	| "apex"
	| "vee"
	| "bowlTop"
	| "bowlBottom"
	| "bowlFull"
	| "ring"
	| "cup"
	| "arcOpen"

export type LetterGroup = "stem" | "round" | "angular"

export interface AlphabetHand {
	width: number
	middle: number
	round: boolean
	serif: boolean
	slant: number
	direction: FlowDirection
	featureWeights: number[]
	pen: PenSpec
}

export interface FeatureParams {
	feature: LetterFeature
	hand: AlphabetHand
}

export interface FeatureShape {
	points: GlyphPoint[]
	straight: boolean
}

export interface AlphabetParams {
	rng: SharedRng
	hand: AlphabetHand
}

export interface BowlParams {
	hand: AlphabetHand
	top: number
	bottom: number
}
