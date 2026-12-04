export interface GlyphPoint {
	x: number
	y: number
}

export type ConscriptStyle =
	| "logographic"
	| "abjad"
	| "alphabet"
	| "runic"
	| "abugida"
	| "rounded"
	| "featural"
	| "syllabics"
	| "stemBow"
	| "bladed"
	| "ogham"
	| "geometric"
	| "squareAbjad"

export interface GlyphImage {
	path: string
	viewBox: string
}

export interface LabeledGlyph {
	label: string
	image: GlyphImage
}

export interface ScriptSample {
	traits: string[]
	letters: LabeledGlyph[]
	write: (text: string) => GlyphImage
}

export interface Conscript extends ScriptSample {
	style: ConscriptStyle
	label: string
	cues: string
	name: string
}

export interface ConscriptSampleParams {
	seed: string
	style: ConscriptStyle
}

export interface ConscriptStyleOption {
	value: ConscriptStyle
	label: string
	cues: string
}
