import type { Glyph } from "@/ui/conscripts/glyph/types"

export type BowStyle =
	| "closedRight"
	| "openRight"
	| "closedLeft"
	| "openLeft"
	| "hookedRight"
	| "curlTop"

export type StemKind = "short" | "tall" | "deep"

export type Tehta =
	| "dot"
	| "dots"
	| "acute"
	| "curlRight"
	| "curlLeft"
	| "circumflex"
	| "wave"

export interface Grade {
	stem: StemKind
	bows: number
}

export interface StemBowLetterParams {
	style: BowStyle
	grade: Grade
}

export interface BowParams {
	style: BowStyle
	cx: number
}

export interface TehtaParams {
	glyph: Glyph
	tehta: Tehta
}
