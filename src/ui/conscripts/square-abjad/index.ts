import type { SharedRng } from "@/model/shared/random/rng"
import { GLYPH } from "@/ui/conscripts/glyph"
import type {
	DistinctCandidate,
	Glyph,
	VowelOnParams,
} from "@/ui/conscripts/glyph/types"
import type { PenStroke } from "@/ui/conscripts/pen/types"
import type {
	PointUnderParams,
	SquareHand,
	SquareLetterParams,
	SquareParams,
	SquarePart,
	VowelPoint,
} from "@/ui/conscripts/square-abjad/types"
import { TRANSCRIBE } from "@/ui/conscripts/transcribe"
import type { GlyphPoint, ScriptSample } from "@/ui/conscripts/types"

const OPTIONAL_PARTS: SquarePart[] = [
	"tag",
	"rightWall",
	"leftLeg",
	"fullLeft",
	"floor",
	"descender",
	"ascender",
	"middleLeg",
	"diagonal",
]
const POINTS: VowelPoint[] = ["dot", "pair", "triad", "bar", "barDot", "column"]
const NARROW_SHARE = 0.15
const POINT_Y = 0.16
const DOT = 0.06

function partLines({ parts, hand }: SquareLetterParams): GlyphPoint[][] {
	const w = hand.width
	const h = hand.height
	const right = parts.includes("descender") ? 0.38 : 0
	const lines: Record<SquarePart, GlyphPoint[][]> = {
		roof: [
			[
				{ x: parts.includes("tag") ? -0.04 : w * 0.1, y: -h },
				{ x: w, y: -h },
			],
		],
		tag: [
			[
				{ x: -0.04, y: -h },
				{ x: -0.04, y: -h + 0.12 },
			],
		],
		rightWall: [
			[
				{ x: w, y: -h },
				{ x: w, y: right },
			],
		],
		leftLeg: [
			[
				{ x: w * 0.12, y: -h * 0.45 },
				{ x: w * 0.12, y: 0 },
			],
		],
		fullLeft: [
			[
				{ x: w * 0.12, y: -h },
				{ x: w * 0.12, y: 0 },
			],
		],
		floor: [
			[
				{ x: 0, y: 0 },
				{ x: w * 1.08, y: 0 },
			],
		],
		descender: parts.includes("rightWall")
			? []
			: [
					[
						{ x: w, y: -h * 0.4 },
						{ x: w, y: right },
					],
				],
		ascender: [
			[
				{ x: w * 0.12, y: -h },
				{ x: w * 0.12, y: -h - 0.3 },
				{ x: w * 0.3, y: -h - 0.36 },
			],
		],
		middleLeg: [
			[
				{ x: w * 0.55, y: -h * 0.55 },
				{ x: w * 0.55, y: 0 },
			],
		],
		diagonal: [
			[
				{ x: w * 0.1, y: -h },
				{ x: w, y: 0 },
			],
		],
	}
	return parts.flatMap((part) => lines[part])
}

function letter({ parts, hand }: SquareLetterParams): Glyph {
	return {
		strokes: partLines({ parts, hand }).map(GLYPH.line),
		advance: hand.width,
	}
}

function narrow({ rng, hand }: SquareParams): DistinctCandidate<Glyph> {
	const tall = rng.random() < 0.5
	const hooked = rng.random() < 0.5
	const top = -hand.height
	const strokes: PenStroke[] = [
		GLYPH.line([
			...(hooked ? [{ x: 0, y: top }] : []),
			{ x: 0.12, y: top },
			{ x: 0.12, y: tall ? 0 : top + hand.height * 0.35 },
		]),
	]
	return { key: `narrow${tall}${hooked}`, value: { strokes, advance: 0.14 } }
}

function sampleLetter({ rng, hand }: SquareParams): DistinctCandidate<Glyph> {
	if (rng.random() < NARROW_SHARE) return narrow({ rng, hand })
	const parts = new Set<SquarePart>(rng.random() < 0.85 ? ["roof"] : [])
	for (const part of rng.sample(OPTIONAL_PARTS, rng.randint(1, 3)))
		parts.add(part)
	if (parts.has("leftLeg") && parts.has("fullLeft")) parts.delete("leftLeg")
	if (parts.has("diagonal") && parts.has("middleLeg")) parts.delete("middleLeg")
	if (parts.has("tag") && !parts.has("roof")) parts.delete("tag")
	if (parts.has("ascender") && !parts.has("roof")) parts.add("roof")
	if (parts.size < 2) parts.add("rightWall")
	const sorted = [...parts].sort()
	return { key: sorted.join("+"), value: letter({ parts: sorted, hand }) }
}

function pointUnder({ point, x }: PointUnderParams): GlyphPoint[][] {
	const dot = (dx: number, dy: number) => [
		{ x: x + dx, y: POINT_Y + dy },
		{ x: x + dx + 0.002, y: POINT_Y + dy },
	]
	switch (point) {
		case "dot":
			return [dot(0, 0)]
		case "pair":
			return [dot(-DOT, 0), dot(DOT, 0)]
		case "triad":
			return [dot(-DOT, 0), dot(DOT, 0), dot(0, DOT * 1.4)]
		case "bar":
			return [
				[
					{ x: x - DOT * 1.5, y: POINT_Y },
					{ x: x + DOT * 1.5, y: POINT_Y },
				],
			]
		case "barDot":
			return [
				[
					{ x: x - DOT * 1.5, y: POINT_Y },
					{ x: x + DOT * 1.5, y: POINT_Y },
				],
				dot(0, DOT * 1.5),
			]
		case "column":
			return [dot(0, -DOT * 0.4), dot(0, DOT), dot(0, DOT * 2.4)]
	}
}

function sampleHand(rng: SharedRng): SquareHand {
	return {
		width: rng.uniform(0.48, 0.62),
		height: rng.uniform(0.52, 0.64),
		pointed: rng.random() < 0.6,
		points: rng.sample(POINTS, TRANSCRIBE.vowels.length),
		pen: {
			kind: "nib",
			width: rng.uniform(0.09, 0.12),
			angle: rng.uniform(1.2, 1.45),
			hairline: 0.016,
		},
	}
}

function sample(rng: SharedRng): ScriptSample {
	const hand = sampleHand(rng)
	const consonants = GLYPH.distinct({
		count: TRANSCRIBE.consonants.length,
		attempts: 1500,
		sample: () => sampleLetter({ rng, hand }),
	})
	const carrier = letter({ parts: ["diagonal", "tag", "roof"], hand })
	const consonantFor = (sound: string) =>
		consonants[TRANSCRIBE.consonants.indexOf(sound) % consonants.length]
	const vowelOn = ({ glyph, vowel }: VowelOnParams): Glyph => ({
		strokes: [
			...glyph.strokes,
			...pointUnder({
				point: hand.points[TRANSCRIBE.vowels.indexOf(vowel)],
				x: glyph.advance / 2,
			}).map(GLYPH.line),
		],
		advance: glyph.advance,
	})
	const unpointed = (text: string) =>
		TRANSCRIBE.words(text).map((word) =>
			TRANSCRIBE.phonemes(word).flatMap((sound, index) => {
				if (!TRANSCRIBE.isVowel(sound)) return [consonantFor(sound)]
				return index === 0 ? [carrier] : []
			}),
		)
	return {
		traits: [
			"square abjad",
			"right-to-left",
			"thick horizontals",
			hand.pointed ? "vowel points below" : "vowels unwritten",
		],
		letters: GLYPH.labeled({
			entries: [
				...[...TRANSCRIBE.consonants].map((label) => ({
					label,
					glyph: consonantFor(label),
				})),
				...(hand.pointed
					? [...TRANSCRIBE.vowels].map((label) => ({
							label,
							glyph: vowelOn({ glyph: carrier, vowel: label }),
						}))
					: [{ label: "ʾ", glyph: carrier }]),
			],
			pen: hand.pen,
		}),
		write: GLYPH.writer({
			pen: hand.pen,
			direction: "rtl",
			letterGap: 0.1,
			wordGap: 0.45,
			separator: null,
			transcribe: hand.pointed
				? GLYPH.pointed({ consonantFor, carrier, vowelOn })
				: unpointed,
		}),
	}
}

export const SQUARE_ABJAD = { sample }
