import type {
	AlphabetGlyphs,
	DistinctParams,
	FlowParams,
	Glyph,
	GlyphWriter,
	JoinParams,
	LabeledParams,
	PointedParams,
	TranslateParams,
	WriterParams,
} from "@/ui/conscripts/glyph/types"
import { PEN } from "@/ui/conscripts/pen"
import type { PenStroke } from "@/ui/conscripts/pen/types"
import { TRANSCRIBE } from "@/ui/conscripts/transcribe"

import type { GlyphPoint, LabeledGlyph } from "@/ui/conscripts/types"

const LABELED_MARGIN = 0.08

function line(points: GlyphPoint[]): PenStroke {
	return { points, smooth: false, profile: "even", weight: 1 }
}

function dot(point: GlyphPoint): PenStroke {
	return line([point, { x: point.x + 0.002, y: point.y }])
}

function translate({ strokes, x, y }: TranslateParams): PenStroke[] {
	return strokes.map((stroke) => ({
		...stroke,
		points: stroke.points.map((point) => ({ x: point.x + x, y: point.y + y })),
	}))
}

function join({ glyphs, gap }: JoinParams): Glyph {
	const strokes: PenStroke[] = []
	let cursor = 0
	for (const glyph of glyphs) {
		strokes.push(...translate({ strokes: glyph.strokes, x: cursor, y: 0 }))
		cursor += glyph.advance + gap
	}
	return { strokes, advance: Math.max(0, cursor - gap) }
}

function flow({
	words,
	direction,
	lineWidth,
	lineHeight,
	letterGap,
	wordGap,
	separator,
}: FlowParams): PenStroke[] {
	const out: PenStroke[] = []
	let row = 0
	let cursor = 0
	const place = (glyph: Glyph) => {
		const x = direction === "ltr" ? cursor : -(cursor + glyph.advance)
		out.push(...translate({ strokes: glyph.strokes, x, y: row * lineHeight }))
		cursor += glyph.advance + wordGap
	}
	for (const word of words) {
		const glyph = join({
			glyphs: direction === "ltr" ? word : [...word].reverse(),
			gap: letterGap,
		})
		if (cursor > 0 && cursor + glyph.advance > lineWidth) {
			row++
			cursor = 0
		}
		if (cursor > 0 && separator) place(separator)
		place(glyph)
	}
	return out
}

function writer({
	pen,
	direction,
	letterGap,
	wordGap,
	separator,
	transcribe,
}: WriterParams): GlyphWriter {
	return (text) =>
		PEN.draw({
			strokes: flow({
				words: transcribe(text),
				direction,
				lineWidth: Number.POSITIVE_INFINITY,
				lineHeight: 0,
				letterGap,
				wordGap,
				separator,
			}),
			pen,
			frame: "fit",
		})
}

function labeled({ entries, pen }: LabeledParams): LabeledGlyph[] {
	const measured = entries.map(({ label, glyph }) => {
		const box = PEN.measure({ strokes: glyph.strokes, pen })
		return {
			label,
			box,
			strokes: translate({
				strokes: glyph.strokes,
				x: -(box.minX + box.maxX) / 2,
				y: 0,
			}),
		}
	})
	const top = Math.min(...measured.map(({ box }) => box.minY))
	const bottom = Math.max(...measured.map(({ box }) => box.maxY))
	const margin = (bottom - top) * LABELED_MARGIN
	const height = bottom - top + margin * 2
	const width = Math.max(
		height * 0.6,
		...measured.map(({ box }) => box.maxX - box.minX + margin * 2),
	)
	const frame = { x: -width / 2, y: top - margin, width, height }
	return measured.map(({ label, strokes }) => ({
		label,
		image: PEN.draw({ strokes, pen, frame }),
	}))
}

function alphabet(glyphs: Glyph[]): AlphabetGlyphs {
	const glyphFor = (letter: string) =>
		glyphs[TRANSCRIBE.sounds.indexOf(letter) % glyphs.length]
	return {
		entries: [...TRANSCRIBE.sounds].map((label) => ({
			label,
			glyph: glyphFor(label),
		})),
		spell: (text) =>
			TRANSCRIBE.words(text).map((word) =>
				TRANSCRIBE.phonemes(word).map(glyphFor),
			),
	}
}

function pointed({
	consonantFor,
	carrier,
	vowelOn,
}: PointedParams): (text: string) => Glyph[][] {
	return (text) =>
		TRANSCRIBE.words(text).map((word) =>
			TRANSCRIBE.syllables(word).flatMap(({ onset, nucleus, coda }) => {
				const base = onset ? consonantFor(onset) : carrier
				const parts = [
					nucleus ? vowelOn({ glyph: base, vowel: nucleus }) : base,
				]
				if (coda) parts.push(consonantFor(coda))
				return parts
			}),
		)
}

function distinct<T>({ count, attempts, sample }: DistinctParams<T>): T[] {
	const keys = new Set<string>()
	const out: T[] = []
	for (let i = 0; i < attempts && out.length < count; i++) {
		const candidate = sample()
		if (keys.has(candidate.key)) continue
		keys.add(candidate.key)
		out.push(candidate.value)
	}
	return out
}

export const GLYPH = {
	line,
	dot,
	translate,
	join,
	flow,
	writer,
	labeled,
	alphabet,
	pointed,
	distinct,
}
