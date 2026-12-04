import type {
	ConscriptStyle,
	GlyphImage,
	LabeledGlyph,
} from "@/ui/conscripts/types"

export type ConscriptStyleFilter = ConscriptStyle | "all"

export interface ConscriptQueryUpdate {
	key: "seed" | "style"
	value: string
}

export interface GlyphSvgProps {
	image: GlyphImage
	label: string
	className: string
}

export interface ScriptLettersProps {
	letters: LabeledGlyph[]
}

export interface ScriptPreviewProps {
	image: GlyphImage | null
	caption: string
}
