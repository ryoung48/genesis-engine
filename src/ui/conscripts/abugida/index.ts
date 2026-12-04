import type { SharedRng } from "@/model/shared/random/rng"
import type {
	AbugidaBody,
	AbugidaHand,
	AbugidaModifier,
	AbugidaParams,
	BodyParams,
	VowelSign,
	WithHeadlineParams,
	WithSignParams,
} from "@/ui/conscripts/abugida/types"
import { GLYPH } from "@/ui/conscripts/glyph"
import type { DistinctCandidate, Glyph } from "@/ui/conscripts/glyph/types"
import type { PenStroke } from "@/ui/conscripts/pen/types"
import { SHAPE } from "@/ui/conscripts/shape"
import { TRANSCRIBE } from "@/ui/conscripts/transcribe"
import type { SyllableUnit } from "@/ui/conscripts/transcribe/types"
import type { GlyphPoint, ScriptSample } from "@/ui/conscripts/types"

const BODIES: AbugidaBody[] = ["loop", "curl", "hook", "zig", "cup", "knot"]
const MODIFIERS: AbugidaModifier[] = ["none", "none", "bar", "nukta"]
const SIGNS: VowelSign[] = ["aa", "i", "e", "u", "o", "ai"]
const SIGN_GAP = 0.18

function bodyPoints({ body, width: w }: BodyParams): GlyphPoint[] {
	switch (body) {
		case "loop":
			return [
				{ x: w * 0.5, y: -1 },
				...SHAPE.arc({
					cx: w * 0.5,
					cy: -0.45,
					rx: w * 0.35,
					ry: 0.3,
					from: -Math.PI / 2,
					to: Math.PI * 1.5,
				}),
			]
		case "curl":
			return [
				...SHAPE.arc({
					cx: w * 0.4,
					cy: -0.75,
					rx: w * 0.35,
					ry: 0.25,
					from: -Math.PI / 2,
					to: Math.PI / 2,
				}),
				...SHAPE.arc({
					cx: w * 0.4,
					cy: -0.25,
					rx: w * 0.4,
					ry: 0.25,
					from: -Math.PI / 2,
					to: -Math.PI * 1.5,
				}),
				{ x: w * 0.9, y: -0.1 },
			]
		case "hook":
			return [
				{ x: w * 0.2, y: -1 },
				...SHAPE.arc({
					cx: w * 0.5,
					cy: -0.5,
					rx: w * 0.3,
					ry: 0.3,
					from: Math.PI,
					to: 0,
				}),
			]
		case "zig":
			return [
				{ x: w * 0.15, y: -1 },
				{ x: w * 0.75, y: -0.62 },
				{ x: w * 0.15, y: -0.3 },
				{ x: w * 0.75, y: 0 },
			]
		case "cup":
			return [
				{ x: w * 0.1, y: -1 },
				...SHAPE.arc({
					cx: w * 0.45,
					cy: -0.4,
					rx: w * 0.35,
					ry: 0.35,
					from: Math.PI,
					to: 0,
				}),
				{ x: w * 0.8, y: -1 },
			]
		case "knot":
			return [
				{ x: w * 0.3, y: -1 },
				{ x: w * 0.3, y: -0.7 },
				...SHAPE.arc({
					cx: w * 0.45,
					cy: -0.5,
					rx: w * 0.2,
					ry: 0.2,
					from: -Math.PI / 2,
					to: Math.PI * 1.5,
				}),
				{ x: w * 0.9, y: -0.5 },
			]
	}
}

function sampleConsonant({
	rng,
	hand,
}: AbugidaParams): DistinctCandidate<Glyph> {
	const stem = rng.random() < hand.stemChance
	const body =
		rng.weightedChoice(BODIES.map((v, i) => ({ v, w: hand.bodyWeights[i] }))) ??
		"loop"
	const modifier = rng.choice(MODIFIERS)
	const w = hand.width
	const bodyWidth = stem ? w * 0.75 : w
	const strokes: PenStroke[] = [
		GLYPH.line(bodyPoints({ body, width: bodyWidth })),
	]
	if (stem)
		strokes.push(
			GLYPH.line([
				{ x: w, y: -1 },
				{ x: w, y: 0 },
			]),
		)
	if (modifier === "bar")
		strokes.push(
			GLYPH.line([
				{ x: bodyWidth * 0.5, y: -0.5 },
				{ x: w, y: -0.5 },
			]),
		)
	if (modifier === "nukta")
		strokes.push(GLYPH.dot({ x: bodyWidth * 0.5, y: 0.2 }))
	return { key: `${stem}|${body}|${modifier}`, value: { strokes, advance: w } }
}

function withSign({ glyph, sign }: WithSignParams): Glyph {
	const a = glyph.advance
	const bar = (x: number) =>
		GLYPH.line([
			{ x, y: -1 },
			{ x, y: 0 },
		])
	const above = (x: number) =>
		GLYPH.line([
			{ x, y: -1 },
			{ x: x - 0.22, y: -1.32 },
		])
	switch (sign) {
		case "aa":
			return {
				strokes: [...glyph.strokes, bar(a + SIGN_GAP)],
				advance: a + SIGN_GAP,
			}
		case "o":
			return {
				strokes: [...glyph.strokes, bar(a + SIGN_GAP), above(a + SIGN_GAP)],
				advance: a + SIGN_GAP,
			}
		case "i":
			return {
				strokes: [
					bar(0),
					GLYPH.line(
						SHAPE.arc({
							cx: (SIGN_GAP + a * 0.6) / 2,
							cy: -1,
							rx: (SIGN_GAP + a * 0.6) / 2,
							ry: 0.3,
							from: Math.PI,
							to: Math.PI * 2,
						}),
					),
					...GLYPH.translate({ strokes: glyph.strokes, x: SIGN_GAP, y: 0 }),
				],
				advance: a + SIGN_GAP,
			}
		case "e":
			return { strokes: [...glyph.strokes, above(a * 0.6)], advance: a }
		case "ai":
			return {
				strokes: [...glyph.strokes, above(a * 0.45), above(a * 0.8)],
				advance: a,
			}
		case "u":
			return {
				strokes: [
					...glyph.strokes,
					GLYPH.line([
						{ x: a * 0.6, y: 0 },
						...SHAPE.arc({
							cx: a * 0.6,
							cy: 0.18,
							rx: 0.12,
							ry: 0.15,
							from: -Math.PI / 2,
							to: Math.PI * 0.8,
						}),
					]),
				],
				advance: a,
			}
	}
}

function withHeadline({ glyph, hand }: WithHeadlineParams): Glyph {
	if (!hand.headline) return glyph
	return {
		strokes: [
			...glyph.strokes,
			GLYPH.line([
				{ x: -0.04, y: -1 },
				{ x: glyph.advance + 0.04, y: -1 },
			]),
		],
		advance: glyph.advance,
	}
}

function sampleHand(rng: SharedRng): AbugidaHand {
	return {
		width: rng.uniform(0.55, 0.8),
		headline: rng.random() < 0.8,
		stemChance: rng.uniform(0.4, 0.8),
		bodyWeights: BODIES.map(() => rng.uniform(0.1, 1)),
		signs: rng.sample(SIGNS, rng.randint(4, 6)),
		pen: {
			kind: "nib",
			width: rng.uniform(0.09, 0.12),
			angle: rng.uniform(1.2, 1.45) * (rng.random() < 0.5 ? -1 : 1),
			hairline: 0.015,
		},
	}
}

function withVirama(glyph: Glyph): Glyph {
	const a = glyph.advance
	return {
		strokes: [
			...glyph.strokes,
			GLYPH.line([
				{ x: a * 0.75, y: 0.08 },
				{ x: a * 0.5, y: 0.3 },
			]),
		],
		advance: a,
	}
}

function sample(rng: SharedRng): ScriptSample {
	const hand = sampleHand(rng)
	const consonants = GLYPH.distinct({
		count: TRANSCRIBE.consonants.length + 1,
		attempts: 600,
		sample: () => sampleConsonant({ rng, hand }),
	})
	const carrier = consonants[consonants.length - 1]
	const consonantFor = (letter: string) =>
		consonants[TRANSCRIBE.consonants.indexOf(letter) % (consonants.length - 1)]
	const signFor = (vowel: string) =>
		vowel === "a" ? null : hand.signs[TRANSCRIBE.vowels.indexOf(vowel) - 1]
	const syllable = ({ onset, nucleus, coda }: SyllableUnit) => {
		const base = onset ? consonantFor(onset) : carrier
		const sign = nucleus ? signFor(nucleus) : null
		const parts = [
			sign
				? withSign({ glyph: base, sign })
				: nucleus
					? base
					: withVirama(base),
		]
		if (coda) parts.push(withVirama(consonantFor(coda)))
		return parts
	}
	const vowelGlyph = (vowel: string) => {
		const sign = signFor(vowel)
		return sign ? withSign({ glyph: carrier, sign }) : carrier
	}
	return {
		traits: [
			"abugida",
			hand.headline ? "joined headline" : "no headline",
			`${hand.signs.length} vowel signs`,
			"virama on bare consonants",
		],
		letters: GLYPH.labeled({
			entries: [
				...[...TRANSCRIBE.consonants].map((label) => ({
					label,
					glyph: consonantFor(label),
				})),
				...[...TRANSCRIBE.vowels].map((label) => ({
					label,
					glyph: vowelGlyph(label),
				})),
			].map(({ label, glyph }) => ({
				label,
				glyph: withHeadline({ glyph, hand }),
			})),
			pen: hand.pen,
		}),
		write: GLYPH.writer({
			pen: hand.pen,
			direction: "ltr",
			letterGap: 0,
			wordGap: 0.45,
			separator: null,
			transcribe: (text) =>
				TRANSCRIBE.words(text).map((word) => [
					withHeadline({
						glyph: GLYPH.join({
							glyphs: TRANSCRIBE.syllables(word).flatMap(syllable),
							gap: 0.04,
						}),
						hand,
					}),
				]),
		}),
	}
}

export const ABUGIDA = { sample }
