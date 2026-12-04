import type { SharedRng } from "@/model/shared/random/rng"
import { GLYPH } from "@/ui/conscripts/glyph"
import type { Glyph } from "@/ui/conscripts/glyph/types"
import type {
	NotchGroup,
	NotchParams,
	OghamHand,
	StemParams,
} from "@/ui/conscripts/ogham/types"
import type { PenStroke } from "@/ui/conscripts/pen/types"
import { TRANSCRIBE } from "@/ui/conscripts/transcribe"
import type { ScriptSample } from "@/ui/conscripts/types"

const GROUPS: NotchGroup[] = ["above", "below", "slant", "through"]
const COUNTS = [1, 2, 3, 4, 5]

function notches({ group, count, hand }: NotchParams): Glyph {
	const { gap, length: l, slant } = hand
	const strokes: PenStroke[] = Array.from({ length: count }, (_, i) => {
		const x = gap * (i + 0.5)
		switch (group) {
			case "above":
				return GLYPH.line([
					{ x, y: 0 },
					{ x: x + slant * l, y: -l },
				])
			case "below":
				return GLYPH.line([
					{ x, y: 0 },
					{ x: x - slant * l, y: l },
				])
			case "slant":
				return GLYPH.line([
					{ x: x - l * 0.45, y: l * 0.75 },
					{ x: x + l * 0.45, y: -l * 0.75 },
				])
			case "through":
				return GLYPH.line([
					{ x, y: l * 0.75 },
					{ x, y: -l * 0.75 },
				])
			case "vowel":
				return hand.vowelDots
					? GLYPH.dot({ x, y: -l * 0.3 })
					: GLYPH.line([
							{ x, y: l * 0.22 },
							{ x, y: -l * 0.22 },
						])
		}
	})
	return { strokes, advance: count * gap }
}

function forfeda(hand: OghamHand): Glyph[] {
	const l = hand.length * 0.6
	return [
		{
			strokes: [
				GLYPH.line([
					{ x: 0, y: -l },
					{ x: l * 1.4, y: l },
				]),
				GLYPH.line([
					{ x: 0, y: l },
					{ x: l * 1.4, y: -l },
				]),
			],
			advance: l * 1.4,
		},
		{
			strokes: [
				GLYPH.line([
					{ x: 0, y: 0 },
					{ x: l * 0.7, y: -l },
					{ x: l * 1.4, y: 0 },
					{ x: l * 0.7, y: l },
					{ x: 0, y: 0 },
				]),
			],
			advance: l * 1.4,
		},
	]
}

function stemmed({ glyph, hand }: StemParams): Glyph {
	const lead = hand.gap * 0.6
	const strokes = [
		GLYPH.line([
			{ x: -lead, y: 0 },
			{ x: glyph.advance + lead, y: 0 },
		]),
		...glyph.strokes,
	]
	if (hand.feathered) {
		strokes.push(
			GLYPH.line([
				{ x: -lead - hand.gap, y: -hand.length * 0.4 },
				{ x: -lead, y: 0 },
				{ x: -lead - hand.gap, y: hand.length * 0.4 },
			]),
		)
	}
	return { strokes, advance: glyph.advance }
}

function sampleHand(rng: SharedRng): OghamHand {
	return {
		gap: rng.uniform(0.12, 0.18),
		length: rng.uniform(0.35, 0.5),
		slant: rng.uniform(-0.45, 0.45),
		vowelDots: rng.random() < 0.5,
		feathered: rng.random() < 0.5,
		pen: {
			kind: "brush",
			weight: rng.uniform(0.035, 0.05),
			contrast: 0,
			angle: 0,
		},
	}
}

function sample(rng: SharedRng): ScriptSample {
	const hand = sampleHand(rng)
	const groups = rng.shuffle(GROUPS)
	const consonantGlyphs = rng.shuffle([
		...groups.flatMap((group) =>
			COUNTS.map((count) => notches({ group, count, hand })),
		),
		...forfeda(hand),
	])
	const glyphFor = (sound: string) =>
		TRANSCRIBE.isVowel(sound)
			? notches({
					group: "vowel",
					count: TRANSCRIBE.vowels.indexOf(sound) + 1,
					hand,
				})
			: consonantGlyphs[
					TRANSCRIBE.consonants.indexOf(sound) % consonantGlyphs.length
				]
	return {
		traits: [
			"notches on a stemline",
			`${groups.length} notch groups of 1–5`,
			hand.vowelDots ? "dotted vowels" : "notched vowels",
			hand.feathered ? "feathered word starts" : "plain word starts",
		],
		letters: GLYPH.labeled({
			entries: TRANSCRIBE.sounds.map((label) => ({
				label,
				glyph: stemmed({
					glyph: glyphFor(label),
					hand: { ...hand, feathered: false },
				}),
			})),
			pen: hand.pen,
		}),
		write: GLYPH.writer({
			pen: hand.pen,
			direction: "ltr",
			letterGap: 0,
			wordGap: 0.45 + (hand.feathered ? hand.gap : 0),
			separator: null,
			transcribe: (text) =>
				TRANSCRIBE.words(text).map((word) => [
					stemmed({
						glyph: GLYPH.join({
							glyphs: TRANSCRIBE.phonemes(word).map(glyphFor),
							gap: hand.gap * 0.7,
						}),
						hand,
					}),
				]),
		}),
	}
}

export const OGHAM = { sample }
