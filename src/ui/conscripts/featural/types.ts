import type { SharedRng } from "@/model/shared/random/rng"
import type { GlyphRect } from "@/ui/conscripts/pen/types"
import type { GlyphPoint } from "@/ui/conscripts/types"

export type JamoBase =
	| "angle"
	| "corner"
	| "box"
	| "ring"
	| "peak"
	| "gate"
	| "zig"
	| "fork"

export type JamoDerivation = "topBar" | "innerBar" | "doubled" | "tick"

export type Jamo = GlyphPoint[][]

export interface Vowel {
	jamo: Jamo
	vertical: boolean
}

export interface DeriveParams {
	jamo: Jamo
	derivation: JamoDerivation
}

export interface PlaceJamoParams {
	jamo: Jamo
	box: GlyphRect
}

export interface BlockParams {
	initial: Jamo
	vowel: Vowel
	final: Jamo | null
}

export type VowelMark = "tick" | "dot" | "ring" | "chevron"

export interface FeaturalHand {
	curveChance: number
	bowedCarrier: boolean
	marks: VowelMark[]
}

export interface FeaturalParams {
	rng: SharedRng
	hand: FeaturalHand
}

export interface VowelMarkParams {
	kind: VowelMark
	at: GlyphPoint
	side: number
	vertical: boolean
}
