import type { SharedRng } from "@/model/shared/random/rng"
import { GLYPH } from "@/ui/conscripts/glyph"
import type { DistinctCandidate, Glyph } from "@/ui/conscripts/glyph/types"
import type { GlyphRect } from "@/ui/conscripts/pen/types"
import { SHAPE } from "@/ui/conscripts/shape"
import type {
	BaseParams,
	GlyphOfParams,
	Orientation,
	OrientParams,
	SyllabicShape,
} from "@/ui/conscripts/syllabics/types"
import { TRANSCRIBE } from "@/ui/conscripts/transcribe"
import type { SyllableUnit } from "@/ui/conscripts/transcribe/types"
import type { GlyphPoint, ScriptSample } from "@/ui/conscripts/types"

const ALL_ORIENTATIONS: Orientation[] = [0, 1, 2, 3].flatMap((quarter) => [
	{ quarter, mirror: false },
	{ quarter, mirror: true },
])
const ORIENTATION_SETS: Orientation[][] = [
	[0, 1, 2, 3].map((quarter) => ({ quarter, mirror: false })),
	[
		{ quarter: 0, mirror: false },
		{ quarter: 0, mirror: true },
		{ quarter: 2, mirror: false },
		{ quarter: 2, mirror: true },
	],
	[
		{ quarter: 0, mirror: false },
		{ quarter: 1, mirror: false },
		{ quarter: 0, mirror: true },
		{ quarter: 3, mirror: false },
	],
]
const BOX: GlyphRect = { x: 0, y: -0.85, width: 0.75, height: 0.85 }
const FINAL_BOX: GlyphRect = { x: 0, y: -1, width: 0.26, height: 0.3 }
const MAX_LETTERS = 40

function orient({ shape, orientation }: OrientParams): SyllabicShape {
	return shape.map((points) => SHAPE.turn({ points, ...orientation }))
}

function shapeKey(shape: SyllabicShape): string {
	return shape
		.flatMap((points) =>
			points.map(
				(point: GlyphPoint) =>
					`${Math.round(point.x * 10)},${Math.round(point.y * 10)}`,
			),
		)
		.sort()
		.join(";")
}

function sampleBase({
	rng,
	curveChance,
}: BaseParams): DistinctCandidate<SyllabicShape> {
	const shape: SyllabicShape = [
		rng.random() < curveChance
			? SHAPE.randomArc(rng)
			: SHAPE.gridPath({ rng, count: rng.randint(2, 4) }),
	]
	if (rng.random() < 0.25) shape.push(SHAPE.gridPath({ rng, count: 2 }))
	const last = shape[0][shape[0].length - 1]
	const value =
		rng.random() < 0.3
			? [
					...shape,
					SHAPE.arc({
						cx: last.x,
						cy: last.y,
						rx: 0.08,
						ry: 0.08,
						from: 0,
						to: Math.PI * 2,
					}),
				]
			: shape
	const keys = ALL_ORIENTATIONS.map((orientation) =>
		shapeKey(orient({ shape: value, orientation })),
	)
	return { key: keys.sort()[0], value }
}

function glyphOf({ shape, box }: GlyphOfParams): Glyph {
	return {
		strokes: shape.map((points) => GLYPH.line(SHAPE.fit({ points, box }))),
		advance: box.width,
	}
}

function sample(rng: SharedRng): ScriptSample {
	const pen = {
		kind: "brush" as const,
		weight: rng.uniform(0.045, 0.06),
		contrast: rng.uniform(0, 0.2),
		angle: 0,
	}
	const orientations = rng.choice(ORIENTATION_SETS)
	const curveChance = rng.uniform(0.15, 0.5)
	const bases = GLYPH.distinct({
		count: rng.randint(11, 14),
		attempts: 400,
		sample: () => sampleBase({ rng, curveChance }),
	})
	const series = bases.map((shape) =>
		orientations.map((orientation) =>
			glyphOf({ shape: orient({ shape, orientation }), box: BOX }),
		),
	)
	const finals = bases.map((shape) => glyphOf({ shape, box: FINAL_BOX }))
	const seriesIndex = (letter: string) =>
		1 + (TRANSCRIBE.consonants.indexOf(letter) % (series.length - 1))
	const vowelIndex = (letter: string) =>
		Math.min(TRANSCRIBE.vowels.indexOf(letter), orientations.length - 1)
	const syllable = ({ onset, nucleus, coda }: SyllableUnit) => {
		const parts = nucleus
			? [series[onset ? seriesIndex(onset) : 0][vowelIndex(nucleus)]]
			: [finals[seriesIndex(onset)]]
		if (coda) parts.push(finals[seriesIndex(coda)])
		return GLYPH.join({ glyphs: parts, gap: 0.06 })
	}
	const labelled = series.map((row, index) => ({
		row,
		prefix:
			index === 0
				? ""
				: ([...TRANSCRIBE.consonants].find(
						(letter) => seriesIndex(letter) === index,
					) ?? "?"),
	}))
	return {
		traits: [
			"syllabic",
			"vowel by rotation",
			`${series.length - 1} consonant series`,
			"raised finals",
		],
		letters: GLYPH.labeled({
			entries: labelled
				.flatMap(({ row, prefix }) =>
					row.map((glyph, index) => ({
						label: `${prefix}${TRANSCRIBE.vowels[index]}`,
						glyph,
					})),
				)
				.slice(0, MAX_LETTERS),
			pen,
		}),
		write: GLYPH.writer({
			pen,
			direction: "ltr",
			letterGap: 0.14,
			wordGap: 0.5,
			separator: null,
			transcribe: (text) =>
				TRANSCRIBE.words(text).map((word) =>
					TRANSCRIBE.syllables(word).map(syllable),
				),
		}),
	}
}

export const SYLLABICS = { sample }
