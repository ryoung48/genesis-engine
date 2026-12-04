import type { SharedRng } from "@/model/shared/random/rng"
import { GLYPH } from "@/ui/conscripts/glyph"
import type { Glyph, VowelOnParams } from "@/ui/conscripts/glyph/types"
import type { NibPen, PenStroke } from "@/ui/conscripts/pen/types"
import { SHAPE } from "@/ui/conscripts/shape"
import type {
	BowParams,
	BowStyle,
	Grade,
	StemBowLetterParams,
	StemKind,
	Tehta,
	TehtaParams,
} from "@/ui/conscripts/stem-bow/types"
import { TRANSCRIBE } from "@/ui/conscripts/transcribe"
import type { GlyphPoint, ScriptSample } from "@/ui/conscripts/types"

const STYLES: BowStyle[] = [
	"closedRight",
	"openRight",
	"closedLeft",
	"openLeft",
	"hookedRight",
	"curlTop",
]
const STEMS: StemKind[] = ["short", "tall", "deep"]
const TEHTAR: Tehta[] = [
	"dot",
	"dots",
	"acute",
	"curlRight",
	"curlLeft",
	"circumflex",
	"wave",
]
const BOW = 0.24
const X_HEIGHT = 0.62

function bow({ style, cx }: BowParams): GlyphPoint[] {
	const cy = -X_HEIGHT / 2
	const ry = X_HEIGHT / 2
	const half = Math.PI / 2
	switch (style) {
		case "closedRight":
			return SHAPE.arc({ cx, cy, rx: BOW, ry, from: -half, to: half })
		case "openRight":
			return SHAPE.arc({ cx, cy, rx: BOW, ry, from: -half, to: half * 0.45 })
		case "closedLeft":
			return SHAPE.arc({ cx, cy, rx: BOW, ry, from: -half, to: -half * 3 })
		case "openLeft":
			return SHAPE.arc({ cx, cy, rx: BOW, ry, from: -half, to: -half * 2.55 })
		case "hookedRight":
			return SHAPE.arc({ cx, cy, rx: BOW, ry, from: half, to: -half * 0.55 })
		case "curlTop":
			return SHAPE.arc({
				cx: cx + BOW * 0.5,
				cy: cy - ry * 0.4,
				rx: BOW * 0.7,
				ry: ry * 0.6,
				from: Math.PI,
				to: Math.PI * 2.4,
			})
	}
}

function letter({ style, grade }: StemBowLetterParams): Glyph {
	const left = style === "closedLeft" || style === "openLeft"
	const stemX = left ? BOW * grade.bows : 0
	const top = grade.stem === "tall" ? -1.2 : -X_HEIGHT
	const bottom = grade.stem === "deep" ? 0.5 : 0
	const strokes: PenStroke[] = [
		GLYPH.line([
			{ x: stemX, y: top },
			{ x: stemX, y: bottom },
		]),
	]
	for (let i = 0; i < grade.bows; i++) {
		strokes.push(
			GLYPH.line(bow({ style, cx: left ? stemX - BOW * i : stemX + BOW * i })),
		)
	}
	return { strokes, advance: BOW * grade.bows + (left ? 0 : BOW * 0.3) }
}

function withTehta({ glyph, tehta }: TehtaParams): Glyph {
	const x = glyph.advance * 0.55
	const y = -X_HEIGHT - 0.22
	const marks: PenStroke[] = (() => {
		switch (tehta) {
			case "dot":
				return [GLYPH.dot({ x, y })]
			case "dots":
				return [
					GLYPH.dot({ x: x - 0.08, y }),
					GLYPH.dot({ x: x + 0.08, y }),
					GLYPH.dot({ x, y: y - 0.12 }),
				]
			case "acute":
				return [
					GLYPH.line([
						{ x: x - 0.06, y: y + 0.04 },
						{ x: x + 0.08, y: y - 0.1 },
					]),
				]
			case "curlRight":
				return [
					GLYPH.line(
						SHAPE.arc({
							cx: x,
							cy: y,
							rx: 0.08,
							ry: 0.06,
							from: Math.PI,
							to: Math.PI * 2,
						}),
					),
				]
			case "curlLeft":
				return [
					GLYPH.line(
						SHAPE.arc({
							cx: x,
							cy: y - 0.06,
							rx: 0.08,
							ry: 0.06,
							from: 0,
							to: Math.PI,
						}),
					),
				]
			case "circumflex":
				return [
					GLYPH.line([
						{ x: x - 0.09, y: y + 0.04 },
						{ x, y: y - 0.07 },
						{ x: x + 0.09, y: y + 0.04 },
					]),
				]
			case "wave":
				return [
					GLYPH.line([
						{ x: x - 0.12, y },
						{ x: x - 0.04, y: y - 0.06 },
						{ x: x + 0.04, y },
						{ x: x + 0.12, y: y - 0.06 },
					]),
				]
		}
	})()
	return { strokes: [...glyph.strokes, ...marks], advance: glyph.advance }
}

function sample(rng: SharedRng): ScriptSample {
	const pen: NibPen = {
		kind: "nib",
		width: rng.uniform(0.08, 0.11),
		angle: rng.uniform(-0.85, -0.4),
		hairline: 0.014,
	}
	const styles = rng.sample(STYLES, 4)
	const grades: Grade[] = rng.sample(
		STEMS.flatMap((stem) => [1, 2].map((bows) => ({ stem, bows }))),
		rng.randint(4, 6),
	)
	const letters = grades.flatMap((grade) =>
		styles.map((style) => letter({ style, grade })),
	)
	const tehtar = rng.sample(TEHTAR, TRANSCRIBE.vowels.length)
	const carrier: Glyph = {
		strokes: [
			GLYPH.line([
				{ x: 0, y: -X_HEIGHT * 0.7 },
				{ x: 0, y: 0 },
			]),
		],
		advance: BOW * 0.6,
	}
	const consonantFor = (letter: string) =>
		letters[TRANSCRIBE.consonants.indexOf(letter) % letters.length]
	const vowelOn = ({ glyph, vowel }: VowelOnParams) =>
		withTehta({ glyph, tehta: tehtar[TRANSCRIBE.vowels.indexOf(vowel)] })
	return {
		traits: [
			"stem and bow",
			`${styles.length} series × ${grades.length} grades`,
			"vowel diacritics",
			"pen-drawn",
		],
		letters: GLYPH.labeled({
			entries: [
				...[...TRANSCRIBE.consonants].map((label) => ({
					label,
					glyph: consonantFor(label),
				})),
				...[...TRANSCRIBE.vowels].map((label) => ({
					label,
					glyph: vowelOn({ glyph: carrier, vowel: label }),
				})),
			],
			pen,
		}),
		write: GLYPH.writer({
			pen,
			direction: "ltr",
			letterGap: 0.12,
			wordGap: 0.45,
			separator: null,
			transcribe: GLYPH.pointed({ consonantFor, carrier, vowelOn }),
		}),
	}
}

export const STEM_BOW = { sample }
