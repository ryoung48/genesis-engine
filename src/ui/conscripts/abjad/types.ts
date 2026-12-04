import type { SharedRng } from "@/model/shared/random/rng"
import type { NibPen, PenStroke } from "@/ui/conscripts/pen/types"
import type { GlyphPoint } from "@/ui/conscripts/types"

export type AbjadMove =
	| "flat"
	| "tooth"
	| "stem"
	| "teeth"
	| "loop"
	| "hump"
	| "dip"

export type AbjadEnding = "rise" | "hookUp" | "fall"

export type AbjadTail = "boat" | "bowl" | "drop" | "swoop"

export interface DotPattern {
	count: number
	placement: "above" | "below"
}

export interface AbjadHand {
	pen: NibPen
	ascender: number
	toothHeight: number
	descender: number
	kashida: number
	slant: number
	loopSize: number
	width: number
	vowels: boolean
	moveWeights: number[]
}

export interface MoveShape {
	points: GlyphPoint[]
	advance: number
	anchor: GlyphPoint
}

export interface AbjadSkeleton {
	body: GlyphPoint[]
	advance: number
	connectsLeft: boolean
	tail: GlyphPoint[]
	anchor: GlyphPoint
	marks: GlyphPoint[][]
}

export interface AbjadLetter {
	skeleton: AbjadSkeleton
	dots: DotPattern
}

export interface HandParams {
	rng: SharedRng
	hand: AbjadHand
}

export interface MoveParams extends HandParams {
	move: AbjadMove
}

export interface EndingParams extends HandParams {
	ending: AbjadEnding
}

export interface TailParams {
	tail: AbjadTail
	hand: AbjadHand
}

export interface WordLayoutParams extends HandParams {
	letters: AbjadLetter[]
	originX: number
	baseline: number
	vowels: boolean
}

export interface WordLayout {
	strokes: PenStroke[]
	width: number
}

export interface DotStrokesParams {
	center: GlyphPoint
	dots: DotPattern
	hand: AbjadHand
}

export interface ShiftParams {
	points: GlyphPoint[]
	x: number
	y: number
}

export interface WordGlyphParams {
	word: string
	vowels: boolean
}
