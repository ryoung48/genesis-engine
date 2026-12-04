import type { SharedRng } from "@/model/shared/random/rng"
import { RNG } from "@/model/shared/random/rng"
import type {
	AbjadEnding,
	AbjadHand,
	AbjadLetter,
	AbjadMove,
	AbjadSkeleton,
	AbjadTail,
	DotPattern,
	DotStrokesParams,
	EndingParams,
	HandParams,
	MoveParams,
	MoveShape,
	ShiftParams,
	TailParams,
	WordGlyphParams,
	WordLayout,
	WordLayoutParams,
} from "@/ui/conscripts/abjad/types"
import { GLYPH } from "@/ui/conscripts/glyph"
import type { Glyph } from "@/ui/conscripts/glyph/types"
import type { PenStroke } from "@/ui/conscripts/pen/types"
import { TRANSCRIBE } from "@/ui/conscripts/transcribe"
import type { GlyphPoint, ScriptSample } from "@/ui/conscripts/types"

const MOVES: AbjadMove[] = [
	"flat",
	"tooth",
	"stem",
	"teeth",
	"loop",
	"hump",
	"dip",
]
const ENDINGS: AbjadEnding[] = ["rise", "hookUp", "fall"]
const TAILS: AbjadTail[] = ["boat", "bowl", "drop", "swoop"]
const DOT_PATTERNS: DotPattern[] = [
	{ count: 1, placement: "above" },
	{ count: 1, placement: "below" },
	{ count: 2, placement: "above" },
	{ count: 2, placement: "below" },
	{ count: 3, placement: "above" },
]
const NO_DOTS: DotPattern = { count: 0, placement: "above" }
const WORD_GAP = 0.32
const GROUP_GAP = 0.07

function shift({ points, x, y }: ShiftParams): GlyphPoint[] {
	return points.map((point) => ({ x: point.x + x, y: point.y + y }))
}

function moveShape({ rng, hand, move }: MoveParams): MoveShape {
	const w = hand.width
	switch (move) {
		case "flat": {
			const length = rng.uniform(0.08, 0.18) * w
			return {
				points: [{ x: -length, y: 0 }],
				advance: length,
				anchor: { x: -length / 2, y: 0 },
			}
		}
		case "tooth":
		case "stem": {
			const width = (move === "stem" ? 0.1 : rng.uniform(0.1, 0.16)) * w
			const height =
				move === "stem"
					? hand.ascender
					: hand.toothHeight * rng.uniform(0.8, 1.2)
			return {
				points: [
					{ x: -width * 0.4, y: 0 },
					{ x: -width * 0.5, y: -height },
					{ x: -width * 0.62, y: 0 },
					{ x: -width, y: 0 },
				],
				advance: width,
				anchor: { x: -width * 0.5, y: -height },
			}
		}
		case "teeth": {
			const width = 0.09 * w
			const height = hand.toothHeight * 0.65
			const points = [0, 1, 2].flatMap((i) => [
				{ x: -width * (i + 0.45), y: 0 },
				{ x: -width * (i + 0.5), y: -height },
				{ x: -width * (i + 0.6), y: 0 },
			])
			points.push({ x: -width * 3.2, y: 0 })
			return {
				points,
				advance: width * 3.2,
				anchor: { x: -width * 1.5, y: -height },
			}
		}
		case "loop": {
			const r = hand.loopSize
			return {
				points: [
					{ x: -0.04, y: 0 },
					{ x: -0.06, y: -1.4 * r },
					{ x: -0.06 - 1.6 * r, y: -1.5 * r },
					{ x: -0.06 - 1.7 * r, y: -0.3 * r },
					{ x: -0.06 - 0.9 * r, y: 0.05 * r },
					{ x: -0.06 - 2.4 * r, y: 0 },
				],
				advance: 0.06 + 2.4 * r,
				anchor: { x: -0.06 - 0.8 * r, y: -1.5 * r },
			}
		}
		case "hump": {
			const width = rng.uniform(0.14, 0.22) * w
			const height = hand.toothHeight * 0.8
			return {
				points: [
					{ x: -width * 0.25, y: -height },
					{ x: -width * 0.75, y: -height },
					{ x: -width, y: 0 },
				],
				advance: width,
				anchor: { x: -width / 2, y: -height },
			}
		}
		case "dip": {
			const width = rng.uniform(0.14, 0.22) * w
			const depth = rng.uniform(0.06, 0.12)
			return {
				points: [
					{ x: -width * 0.5, y: depth },
					{ x: -width, y: 0 },
				],
				advance: width,
				anchor: { x: -width / 2, y: 0 },
			}
		}
	}
}

function endingShape({ hand, ending }: EndingParams): MoveShape {
	const w = hand.width
	switch (ending) {
		case "rise":
			return {
				points: [
					{ x: -0.04, y: 0 },
					{ x: -0.06, y: -hand.ascender },
				],
				advance: 0.08,
				anchor: { x: -0.05, y: -hand.ascender },
			}
		case "hookUp":
			return {
				points: [
					{ x: -0.18 * w, y: 0 },
					{ x: -0.07 * w, y: -hand.toothHeight * 1.1 },
				],
				advance: 0.2 * w,
				anchor: { x: -0.12 * w, y: -hand.toothHeight * 1.1 },
			}
		case "fall":
			return {
				points: [
					{ x: -0.06 * w, y: 0.04 },
					{ x: -0.16 * w, y: hand.descender * 0.7 },
					{ x: -0.3 * w, y: hand.descender * 0.85 },
				],
				advance: 0.3 * w,
				anchor: { x: -0.05 * w, y: 0 },
			}
	}
}

function tailPoints({ tail, hand }: TailParams): GlyphPoint[] {
	const w = hand.width
	const d = hand.descender
	switch (tail) {
		case "boat":
			return [
				{ x: -0.05 * w, y: 0.07 },
				{ x: -0.3 * w, y: 0.08 },
				{ x: -0.4 * w, y: -0.1 },
			]
		case "bowl":
			return [
				{ x: -0.04 * w, y: 0.12 },
				{ x: -0.16 * w, y: d * 0.7 },
				{ x: -0.32 * w, y: d * 0.45 },
				{ x: -0.36 * w, y: 0.02 },
			]
		case "drop":
			return [
				{ x: -0.03 * w, y: 0.15 },
				{ x: -0.05 * w, y: d },
			]
		case "swoop":
			return [
				{ x: -0.2 * w, y: 0.03 },
				{ x: -0.45 * w, y: 0.02 },
				{ x: -0.52 * w, y: -0.1 },
			]
	}
}

function sampleSkeleton({ rng, hand }: HandParams): AbjadSkeleton {
	const connectsLeft = rng.random() < 0.72
	const shapes: MoveShape[] = Array.from(
		{ length: connectsLeft ? rng.randint(1, 2) : rng.randint(0, 1) },
		() =>
			moveShape({
				rng,
				hand,
				move:
					rng.weightedChoice(
						MOVES.map((v, i) => ({ v, w: hand.moveWeights[i] })),
					) ?? "tooth",
			}),
	)
	if (!connectsLeft)
		shapes.push(endingShape({ rng, hand, ending: rng.choice(ENDINGS) }))
	const body: GlyphPoint[] = []
	let x = 0
	let anchor: GlyphPoint = null
	for (const shape of shapes) {
		body.push(...shift({ points: shape.points, x, y: 0 }))
		anchor ??= { x: shape.anchor.x + x, y: shape.anchor.y }
		x -= shape.advance
	}
	const marks =
		rng.random() < 0.15
			? [
					[
						{ x: x * 0.5 + 0.06, y: -hand.ascender * 0.55 },
						{ x: x * 0.5 - 0.12, y: -hand.ascender * 0.8 },
					],
				]
			: []
	return {
		body,
		advance: -x,
		connectsLeft,
		tail: connectsLeft ? tailPoints({ tail: rng.choice(TAILS), hand }) : [],
		anchor,
		marks,
	}
}

function dotStrokes({ center, dots, hand }: DotStrokesParams): PenStroke[] {
	const ux = Math.cos(hand.pen.angle + Math.PI / 2) * hand.pen.width * 0.25
	const uy = Math.sin(hand.pen.angle + Math.PI / 2) * hand.pen.width * 0.25
	const gap = hand.pen.width * 0.9
	const stack = dots.placement === "above" ? -gap * 0.9 : gap * 0.9
	const offsets =
		dots.count === 1
			? [{ x: 0, y: 0 }]
			: dots.count === 2
				? [
						{ x: -gap / 2, y: 0 },
						{ x: gap / 2, y: 0 },
					]
				: [
						{ x: -gap / 2, y: 0 },
						{ x: gap / 2, y: 0 },
						{ x: 0, y: stack },
					]
	return offsets.map((offset) => ({
		points: [
			{ x: center.x + offset.x - ux, y: center.y + offset.y - uy },
			{ x: center.x + offset.x + ux, y: center.y + offset.y + uy },
		],
		smooth: false,
		profile: "even",
		weight: 1,
	}))
}

function layoutWord({
	rng,
	hand,
	letters,
	originX,
	baseline,
	vowels,
}: WordLayoutParams): WordLayout {
	const strokes: PenStroke[] = []
	let current: GlyphPoint[] = []
	let x = originX
	const flush = () => {
		if (current.length > 1) {
			strokes.push({
				points: current,
				smooth: true,
				profile: "even",
				weight: 1,
			})
		}
		current = []
	}
	letters.forEach((letter, i) => {
		const { skeleton } = letter
		const joined = i > 0 && letters[i - 1].skeleton.connectsLeft
		if (joined) {
			x -= hand.kashida * rng.uniform(0.5, 1.5)
			current.push({ x, y: baseline })
		} else {
			if (i > 0) x -= GROUP_GAP
			current = [{ x, y: baseline }]
		}
		current.push(...shift({ points: skeleton.body, x, y: baseline }))
		const exitX = x - skeleton.advance
		const last = i === letters.length - 1
		if (skeleton.connectsLeft && last) {
			current.push(...shift({ points: skeleton.tail, x: exitX, y: baseline }))
		}
		if (!skeleton.connectsLeft || last) flush()
		for (const mark of skeleton.marks) {
			strokes.push({
				points: shift({ points: mark, x, y: baseline }),
				smooth: false,
				profile: "taperEnd",
				weight: 0.8,
			})
		}
		const anchor = { x: x + skeleton.anchor.x, y: baseline + skeleton.anchor.y }
		const dotsAbove = letter.dots.count > 0 && letter.dots.placement === "above"
		if (letter.dots.count > 0) {
			const center = dotsAbove
				? {
						x: anchor.x,
						y: Math.min(anchor.y, baseline - hand.toothHeight * 0.6) - 0.15,
					}
				: { x: anchor.x, y: baseline + 0.2 }
			strokes.push(...dotStrokes({ center, dots: letter.dots, hand }))
		}
		if (vowels && rng.random() < 0.3) {
			const top =
				Math.min(anchor.y, baseline - hand.toothHeight) -
				(dotsAbove ? 0.36 : 0.18)
			strokes.push({
				points: [
					{ x: anchor.x + 0.07, y: top - 0.03 },
					{ x: anchor.x - 0.07, y: top + 0.03 },
				],
				smooth: false,
				profile: "taperEnd",
				weight: 0.7,
			})
		}
		x = exitX
	})
	flush()
	return {
		strokes: strokes.map((stroke) => ({
			...stroke,
			points: stroke.points.map((point) => ({
				x: point.x - (point.y - baseline) * hand.slant,
				y: point.y,
			})),
		})),
		width: originX - x,
	}
}

function sampleHand(rng: SharedRng): AbjadHand {
	return {
		pen: {
			kind: "nib",
			width: rng.uniform(0.08, 0.12),
			angle: rng.uniform(0.5, 1.3) * (rng.random() < 0.75 ? -1 : 1),
			hairline: 0.012,
		},
		ascender: rng.uniform(0.7, 1.05),
		toothHeight: rng.uniform(0.13, 0.26),
		descender: rng.uniform(0.25, 0.45),
		kashida: rng.uniform(0.04, 0.18),
		slant: rng.uniform(-0.08, 0.22),
		loopSize: rng.uniform(0.06, 0.1),
		width: rng.uniform(0.8, 1.2),
		vowels: rng.random() < 0.5,
		moveWeights: MOVES.map(() => rng.uniform(0.1, 1)),
	}
}

function sampleLetters({ rng, hand }: HandParams): AbjadLetter[] {
	const letters: AbjadLetter[] = []
	const skeletonCount = rng.randint(9, 12)
	for (let i = 0; i < skeletonCount; i++) {
		const skeleton = sampleSkeleton({ rng, hand })
		const variants = rng.randint(1, 3)
		letters.push({ skeleton, dots: NO_DOTS })
		for (const dots of rng.sample(DOT_PATTERNS, variants - 1)) {
			letters.push({ skeleton, dots })
		}
	}
	return rng.shuffle(letters)
}

function boundsGlyph(strokes: PenStroke[]): Glyph {
	const xs = strokes.flatMap((stroke) => stroke.points.map((point) => point.x))
	const minX = Math.min(...xs)
	return {
		strokes: GLYPH.translate({ strokes, x: -minX, y: 0 }),
		advance: Math.max(...xs) - minX,
	}
}

function sample(rng: SharedRng): ScriptSample {
	const hand = sampleHand(rng)
	const letters = sampleLetters({ rng, hand })
	const salt = rng.randint(1, 1_000_000_000)
	const letterFor = (letter: string) =>
		letters[TRANSCRIBE.sounds.indexOf(letter) % letters.length]
	const wordGlyph = ({ word, vowels }: WordGlyphParams) =>
		boundsGlyph(
			layoutWord({
				rng: RNG.createStringRng({ seed: `${salt}:${word}` }),
				hand,
				letters: TRANSCRIBE.phonemes(word)
					.filter((letter, index) => index === 0 || !TRANSCRIBE.isVowel(letter))
					.map(letterFor),
				originX: 0,
				baseline: 0,
				vowels,
			}).strokes,
		)
	return {
		traits: [
			"cursive",
			"right-to-left",
			"vowels only word-initially",
			hand.vowels ? "vowel-marked" : "unvocalized",
			hand.slant > 0.1 ? "slanted" : "upright",
		],
		letters: GLYPH.labeled({
			entries: TRANSCRIBE.sounds.map((label) => ({
				label,
				glyph: wordGlyph({ word: label, vowels: false }),
			})),
			pen: hand.pen,
		}),
		write: GLYPH.writer({
			pen: hand.pen,
			direction: "rtl",
			letterGap: 0,
			wordGap: WORD_GAP,
			separator: null,
			transcribe: (text) =>
				TRANSCRIBE.words(text).map((word) => [
					wordGlyph({ word, vowels: hand.vowels }),
				]),
		}),
	}
}

export const ABJAD = { sample }
