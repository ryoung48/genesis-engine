import type { PenSpec, PenStroke } from "@/ui/conscripts/pen/types"
import type { GlyphImage } from "@/ui/conscripts/types"

export interface Glyph {
	strokes: PenStroke[]
	advance: number
}

export interface JoinParams {
	glyphs: Glyph[]
	gap: number
}

export type FlowDirection = "ltr" | "rtl"

export interface FlowParams {
	words: Glyph[][]
	direction: FlowDirection
	lineWidth: number
	lineHeight: number
	letterGap: number
	wordGap: number
	separator: Glyph | null
}

export interface DistinctCandidate<T> {
	key: string
	value: T
}

export interface DistinctParams<T> {
	count: number
	attempts: number
	sample: () => DistinctCandidate<T>
}

export interface TranslateParams {
	strokes: PenStroke[]
	x: number
	y: number
}

export interface LabeledEntry {
	label: string
	glyph: Glyph
}

export interface LabeledParams {
	entries: LabeledEntry[]
	pen: PenSpec
}

export interface WriterParams {
	pen: PenSpec
	direction: FlowDirection
	letterGap: number
	wordGap: number
	separator: Glyph | null
	transcribe: (text: string) => Glyph[][]
}

export interface AlphabetGlyphs {
	entries: LabeledEntry[]
	spell: (text: string) => Glyph[][]
}

export type GlyphWriter = (text: string) => GlyphImage

export interface VowelOnParams {
	glyph: Glyph
	vowel: string
}

export interface PointedParams {
	consonantFor: (sound: string) => Glyph
	carrier: Glyph
	vowelOn: (params: VowelOnParams) => Glyph
}
