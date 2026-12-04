import type { SharedRng } from "@/model/shared/random/rng"
import { GLYPH } from "@/ui/conscripts/glyph"
import type { DistinctCandidate, Glyph } from "@/ui/conscripts/glyph/types"
import type { PenStroke } from "@/ui/conscripts/pen/types"
import type {
	RoundedExtra,
	RoundedHand,
	RoundedParams,
} from "@/ui/conscripts/rounded/types"
import { SHAPE } from "@/ui/conscripts/shape"
import { TRANSCRIBE } from "@/ui/conscripts/transcribe"
import type { ScriptSample } from "@/ui/conscripts/types"

const EXTRAS: RoundedExtra[] = [
	"inner",
	"innerBar",
	"twin",
	"tailDown",
	"tailUp",
]
const GAPS = [-Math.PI / 2, Math.PI / 2, 0, Math.PI]

function sampleLetter({ rng, hand }: RoundedParams): DistinctCandidate<Glyph> {
	const r = hand.radius
	const ry = r * hand.squash
	const open = rng.random() < 0.7
	const gap = rng.choice(GAPS)
	const gapSize = rng.uniform(0.6, 1.1)
	const extras = rng.sample(
		EXTRAS.filter(
			(extra) => rng.random() < hand.extraWeights[EXTRAS.indexOf(extra)],
		),
		rng.randint(0, 2),
	)
	const ring = (cx: number) =>
		GLYPH.line(
			open
				? SHAPE.arc({
						cx,
						cy: -ry,
						rx: r,
						ry,
						from: gap + gapSize / 2,
						to: gap + Math.PI * 2 - gapSize / 2,
					})
				: SHAPE.arc({ cx, cy: -ry, rx: r, ry, from: 0, to: Math.PI * 2 }),
		)
	const strokes: PenStroke[] = [ring(r)]
	let advance = r * 2
	for (const extra of extras) {
		switch (extra) {
			case "inner":
				strokes.push(
					GLYPH.line(
						SHAPE.arc({
							cx: r,
							cy: -ry,
							rx: r * 0.32,
							ry: ry * 0.32,
							from: 0,
							to: Math.PI * 2,
						}),
					),
				)
				break
			case "innerBar":
				strokes.push(
					GLYPH.line([
						{ x: r, y: -ry * 1.5 },
						{ x: r, y: -ry * 0.4 },
					]),
				)
				break
			case "twin":
				strokes.push(ring(r * 3))
				advance = r * 4
				break
			case "tailDown":
				strokes.push(
					GLYPH.line([
						{ x: advance, y: -ry },
						{ x: advance, y: 0.25 },
						...SHAPE.arc({
							cx: advance - 0.1,
							cy: 0.25,
							rx: 0.1,
							ry: 0.1,
							from: 0,
							to: Math.PI,
						}),
					]),
				)
				break
			case "tailUp":
				strokes.push(
					GLYPH.line([
						{ x: advance, y: -ry },
						{ x: advance, y: -1.05 },
						...SHAPE.arc({
							cx: advance - 0.1,
							cy: -1.05,
							rx: 0.1,
							ry: 0.1,
							from: 0,
							to: -Math.PI * 1.2,
						}),
					]),
				)
				break
		}
	}
	const tick = hand.topTick && rng.random() < 0.6
	if (tick) {
		strokes.push(
			GLYPH.line([
				{ x: r * 0.55, y: -ry * 2 - 0.08 },
				{ x: r * 0.85, y: -ry * 2 - 0.14 },
				{ x: r * 1.4, y: -ry * 2 - 0.26 },
			]),
		)
	}
	return {
		key: `${open ? gap : "closed"}|${extras.sort().join(",")}|${tick}`,
		value: { strokes, advance },
	}
}

function sampleHand(rng: SharedRng): RoundedHand {
	return {
		radius: rng.uniform(0.26, 0.36),
		squash: rng.uniform(0.85, 1.1),
		topTick: rng.random() < 0.35,
		wordGap: rng.random() < 0.4 ? 0.12 : 0.42,
		extraWeights: EXTRAS.map(() => rng.uniform(0.2, 0.9)),
		pen: {
			kind: "brush",
			weight: rng.uniform(0.04, 0.06),
			contrast: rng.uniform(0.1, 0.4),
			angle: 0,
		},
	}
}

function sample(rng: SharedRng): ScriptSample {
	const hand = sampleHand(rng)
	const letters = GLYPH.alphabet(
		GLYPH.distinct({
			count: TRANSCRIBE.sounds.length,
			attempts: 600,
			sample: () => sampleLetter({ rng, hand }),
		}),
	)
	return {
		traits: [
			"rounded",
			hand.wordGap < 0.2 ? "no word spaces" : "spaced words",
			hand.topTick ? "top ticks" : "plain tops",
		],
		letters: GLYPH.labeled({
			entries: letters.entries,
			pen: hand.pen,
		}),
		write: GLYPH.writer({
			pen: hand.pen,
			direction: "ltr",
			letterGap: 0.07,
			wordGap: hand.wordGap,
			separator: null,
			transcribe: letters.spell,
		}),
	}
}

export const ROUNDED = { sample }
