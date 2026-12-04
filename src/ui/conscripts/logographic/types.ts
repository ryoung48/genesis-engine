import type { SharedRng } from "@/model/shared/random/rng"
import type { BrushPen, GlyphRect } from "@/ui/conscripts/pen/types"
import type { GlyphPoint } from "@/ui/conscripts/types"

export type LogoStrokeKind =
	| "heng"
	| "shu"
	| "pie"
	| "na"
	| "dian"
	| "ti"
	| "hengZhe"
	| "shuZhe"
	| "shuGou"
	| "hengZheGou"

export interface StrokeSpec {
	kind: LogoStrokeKind
	from: GlyphPoint
	to: GlyphPoint
}

export type ComponentArchetype =
	| "lattice"
	| "frame"
	| "radiating"
	| "dots"
	| "hooked"
	| "valley"

export type CharacterLayout =
	| "single"
	| "leftRight"
	| "topBottom"
	| "enclose"
	| "triple"

export interface LogographicHand {
	tilt: number
	curvature: number
	roundCorners: boolean
	complexity: number
	archetypeWeights: number[]
	layoutWeights: number[]
	pen: BrushPen
}

export interface Enclosure {
	specs: StrokeSpec[]
	inner: GlyphRect
}

export interface LogographicScript {
	hand: LogographicHand
	radicals: StrokeSpec[][]
	enclosures: Enclosure[]
}

export interface PlaceParams {
	specs: StrokeSpec[]
	box: GlyphRect
}

export interface ComposeParams {
	rng: SharedRng
	script: LogographicScript
	box: GlyphRect
	depth: number
}

export interface BuildStrokeParams {
	spec: StrokeSpec
	hand: LogographicHand
	weight: number
}

export interface CornerParams {
	points: GlyphPoint[]
	round: boolean
}

export interface SpreadParams {
	rng: SharedRng
	count: number
	lo: number
	hi: number
}

export interface CharacterStrokesParams {
	specs: StrokeSpec[]
	hand: LogographicHand
}

export interface SampleRadicalParams {
	rng: SharedRng
	hand: LogographicHand
}

export interface MapPointParams {
	point: GlyphPoint
	box: GlyphRect
}
