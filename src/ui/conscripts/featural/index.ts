import type { SharedRng } from "@/model/shared/random/rng"
import type {
	BlockParams,
	DeriveParams,
	FeaturalHand,
	FeaturalParams,
	Jamo,
	JamoDerivation,
	PlaceJamoParams,
	Vowel,
	VowelMark,
	VowelMarkParams,
} from "@/ui/conscripts/featural/types"
import { GLYPH } from "@/ui/conscripts/glyph"
import type { DistinctCandidate, Glyph } from "@/ui/conscripts/glyph/types"
import type { GlyphRect, PenStroke } from "@/ui/conscripts/pen/types"
import { SHAPE } from "@/ui/conscripts/shape"
import { TRANSCRIBE } from "@/ui/conscripts/transcribe"
import type { SyllableUnit } from "@/ui/conscripts/transcribe/types"
import type { GlyphPoint, ScriptSample } from "@/ui/conscripts/types"

const DERIVATIONS: JamoDerivation[] = ["topBar", "innerBar", "doubled", "tick"]
const MARKS: VowelMark[] = ["tick", "dot", "ring", "chevron"]
const UNIT_CELL: GlyphRect = { x: 0, y: -1, width: 1, height: 1 }

function placeJamo({ jamo, box }: PlaceJamoParams): Jamo {
	return jamo.map((points) => SHAPE.fit({ points, box }))
}

function derive({ jamo, derivation }: DeriveParams): Jamo {
	switch (derivation) {
		case "topBar":
			return [
				[
					{ x: 0.2, y: 0.05 },
					{ x: 0.8, y: 0.05 },
				],
				...placeJamo({ jamo, box: { x: 0, y: 0.2, width: 1, height: 0.8 } }),
			]
		case "innerBar":
			return [
				...jamo,
				[
					{ x: 0.3, y: 0.5 },
					{ x: 0.7, y: 0.5 },
				],
			]
		case "doubled":
			return [
				...placeJamo({ jamo, box: { x: 0, y: 0, width: 0.5, height: 1 } }),
				...placeJamo({ jamo, box: { x: 0.5, y: 0, width: 0.5, height: 1 } }),
			]
		case "tick":
			return [
				[
					{ x: 0.5, y: 0 },
					{ x: 0.5, y: 0.15 },
				],
				...placeJamo({ jamo, box: { x: 0, y: 0.15, width: 1, height: 0.85 } }),
			]
	}
}

function sampleBase({ rng, hand }: FeaturalParams): DistinctCandidate<Jamo> {
	const jamo: Jamo =
		rng.random() < hand.curveChance
			? [SHAPE.randomArc(rng)]
			: [SHAPE.gridPath({ rng, count: rng.randint(2, 4) })]
	if (rng.random() < 0.3) jamo.push(SHAPE.gridPath({ rng, count: 2 }))
	return {
		key: jamo
			.flat()
			.map((point) => `${Math.round(point.x * 10)},${Math.round(point.y * 10)}`)
			.sort()
			.join(";"),
		value: jamo,
	}
}

function mark({ kind, at, side, vertical }: VowelMarkParams): GlyphPoint[] {
	const dx = vertical ? 0.28 * side : 0
	const dy = vertical ? 0 : -0.28 * side
	const end = { x: at.x + dx, y: at.y + dy }
	switch (kind) {
		case "tick":
			return [at, end]
		case "dot":
			return [end, { x: end.x + 0.002, y: end.y }]
		case "ring":
			return SHAPE.arc({
				cx: end.x,
				cy: end.y,
				rx: 0.08,
				ry: 0.08,
				from: 0,
				to: Math.PI * 2,
			})
		case "chevron":
			return vertical
				? [{ x: at.x, y: at.y - 0.12 }, end, { x: at.x, y: at.y + 0.12 }]
				: [{ x: at.x - 0.12, y: at.y }, end, { x: at.x + 0.12, y: at.y }]
	}
}

function sampleVowel({ rng, hand }: FeaturalParams): DistinctCandidate<Vowel> {
	const vertical = rng.random() < 0.55
	const slots = rng.sample([0.3, 0.5, 0.7], rng.randint(1, 2))
	const marks = slots.map((slot) => ({
		slot,
		side: rng.random() < 0.7 ? 1 : -1,
		kind: rng.choice(hand.marks),
	}))
	const carrier = hand.bowedCarrier
		? vertical
			? SHAPE.arc({
					cx: 0.2,
					cy: 0.5,
					rx: 0.3,
					ry: 0.45,
					from: -Math.PI / 2,
					to: Math.PI / 2,
				})
			: SHAPE.arc({
					cx: 0.5,
					cy: 0.75,
					rx: 0.45,
					ry: 0.25,
					from: Math.PI,
					to: Math.PI * 2,
				})
		: vertical
			? [
					{ x: 0.5, y: 0.05 },
					{ x: 0.5, y: 0.95 },
				]
			: [
					{ x: 0.05, y: 0.55 },
					{ x: 0.95, y: 0.55 },
				]
	const anchor = (slot: number) =>
		hand.bowedCarrier
			? vertical
				? { x: 0.2 + 0.3 * Math.sin(Math.acos((slot - 0.5) / 0.45)), y: slot }
				: { x: slot, y: 0.75 - 0.25 * Math.sin(Math.acos((slot - 0.5) / 0.45)) }
			: vertical
				? { x: 0.5, y: slot }
				: { x: slot, y: 0.55 }
	return {
		key: `${vertical}|${marks
			.map((entry) => `${entry.slot}${entry.side}${entry.kind}`)
			.sort()
			.join(",")}`,
		value: {
			jamo: [
				carrier,
				...marks.map((entry) =>
					mark({
						kind: entry.kind,
						at: anchor(entry.slot),
						side: entry.side,
						vertical,
					}),
				),
			],
			vertical,
		},
	}
}

function strokes(jamo: Jamo): PenStroke[] {
	return jamo.map((points) => GLYPH.line(points))
}

function block({ initial, vowel, final }: BlockParams): Glyph {
	const cell = (box: GlyphRect) => ({
		x: box.x,
		y: box.y - 1,
		width: box.width,
		height: box.height,
	})
	const parts = vowel.vertical
		? [
				placeJamo({
					jamo: initial,
					box: cell({
						x: 0.05,
						y: 0.05,
						width: 0.5,
						height: final ? 0.5 : 0.9,
					}),
				}),
				placeJamo({
					jamo: vowel.jamo,
					box: cell({
						x: 0.5,
						y: 0.02,
						width: 0.45,
						height: final ? 0.6 : 0.96,
					}),
				}),
			]
		: [
				placeJamo({
					jamo: initial,
					box: cell({
						x: 0.15,
						y: 0.03,
						width: 0.7,
						height: final ? 0.33 : 0.5,
					}),
				}),
				placeJamo({
					jamo: vowel.jamo,
					box: cell({
						x: 0.03,
						y: final ? 0.25 : 0.42,
						width: 0.94,
						height: final ? 0.4 : 0.55,
					}),
				}),
			]
	if (final)
		parts.push(
			placeJamo({
				jamo: final,
				box: cell({ x: 0.15, y: 0.66, width: 0.7, height: 0.3 }),
			}),
		)
	return { strokes: parts.flatMap(strokes), advance: 1 }
}

function sample(rng: SharedRng): ScriptSample {
	const pen = {
		kind: "brush" as const,
		weight: rng.uniform(0.032, 0.048),
		contrast: rng.uniform(0, 0.6),
		angle: rng.uniform(0, 0.25),
	}
	const hand: FeaturalHand = {
		curveChance: rng.uniform(0.1, 0.5),
		bowedCarrier: rng.random() < 0.4,
		marks: rng.sample(MARKS, rng.randint(1, 3)),
	}
	const bases = GLYPH.distinct({
		count: 6,
		attempts: 120,
		sample: () => sampleBase({ rng, hand }),
	})
	const derivations = rng.sample(DERIVATIONS, rng.randint(2, 3))
	const consonants: Jamo[] = [
		...bases,
		...derivations.flatMap((derivation) =>
			bases.map((jamo) => derive({ jamo, derivation })),
		),
	]
	const vowels = GLYPH.distinct({
		count: 6,
		attempts: 200,
		sample: () => sampleVowel({ rng, hand }),
	})
	const silent = consonants[0]
	const schwa = vowels[vowels.length - 1]
	const consonantFor = (letter: string) =>
		consonants[
			1 + (TRANSCRIBE.consonants.indexOf(letter) % (consonants.length - 1))
		]
	const vowelFor = (letter: string) =>
		vowels[TRANSCRIBE.vowels.indexOf(letter) % vowels.length]
	const syllable = ({ onset, nucleus, coda }: SyllableUnit) =>
		block({
			initial: onset ? consonantFor(onset) : silent,
			vowel: nucleus ? vowelFor(nucleus) : schwa,
			final: coda ? consonantFor(coda) : null,
		})
	const jamoGlyph = (jamo: Jamo) => ({
		strokes: strokes(placeJamo({ jamo, box: UNIT_CELL })),
		advance: 1,
	})
	return {
		traits: [
			"featural",
			"syllable blocks",
			`${derivations.length} stroke derivations`,
			`${hand.marks.join(", ")} vowel marks`,
		],
		letters: GLYPH.labeled({
			entries: [
				{ label: "∅", glyph: jamoGlyph(silent) },
				...[...TRANSCRIBE.consonants].map((label) => ({
					label,
					glyph: jamoGlyph(consonantFor(label)),
				})),
				...[...TRANSCRIBE.vowels].map((label) => ({
					label,
					glyph: jamoGlyph(vowelFor(label).jamo),
				})),
				{ label: "ə", glyph: jamoGlyph(schwa.jamo) },
			],
			pen,
		}),
		write: GLYPH.writer({
			pen,
			direction: "ltr",
			letterGap: 0.1,
			wordGap: 0.5,
			separator: null,
			transcribe: (text) =>
				TRANSCRIBE.words(text).map((word) =>
					TRANSCRIBE.syllables(word).map(syllable),
				),
		}),
	}
}

export const FEATURAL = { sample }
