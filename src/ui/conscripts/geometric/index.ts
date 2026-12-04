import type { SharedRng } from "@/model/shared/random/rng"
import type {
	GeometricHand,
	GeometricParams,
	GeometricPrimitive,
} from "@/ui/conscripts/geometric/types"
import { GLYPH } from "@/ui/conscripts/glyph"
import type { DistinctCandidate, Glyph } from "@/ui/conscripts/glyph/types"
import type { PenStroke } from "@/ui/conscripts/pen/types"
import { SHAPE } from "@/ui/conscripts/shape"
import { TRANSCRIBE } from "@/ui/conscripts/transcribe"
import type { GlyphPoint, ScriptSample } from "@/ui/conscripts/types"

const PRIMITIVES: GeometricPrimitive[] = [
	"circle",
	"dot",
	"square",
	"triangle",
	"vbar",
	"hbar",
	"cross",
	"saltire",
	"twoDots",
	"threeDots",
	"smallRing",
]
const OUTLINES: GeometricPrimitive[] = ["circle", "square", "triangle"]

function primitiveLines(primitive: GeometricPrimitive): GlyphPoint[][] {
	switch (primitive) {
		case "circle":
			return [
				SHAPE.arc({
					cx: 0.5,
					cy: 0.5,
					rx: 0.42,
					ry: 0.42,
					from: 0,
					to: Math.PI * 2,
				}),
			]
		case "dot":
			return [
				[
					{ x: 0.5, y: 0.5 },
					{ x: 0.502, y: 0.5 },
				],
			]
		case "square":
			return [
				[
					{ x: 0.1, y: 0.1 },
					{ x: 0.9, y: 0.1 },
					{ x: 0.9, y: 0.9 },
					{ x: 0.1, y: 0.9 },
					{ x: 0.1, y: 0.1 },
				],
			]
		case "triangle":
			return [
				[
					{ x: 0.5, y: 0.08 },
					{ x: 0.92, y: 0.9 },
					{ x: 0.08, y: 0.9 },
					{ x: 0.5, y: 0.08 },
				],
			]
		case "vbar":
			return [
				[
					{ x: 0.5, y: 0.02 },
					{ x: 0.5, y: 0.98 },
				],
			]
		case "hbar":
			return [
				[
					{ x: 0.02, y: 0.5 },
					{ x: 0.98, y: 0.5 },
				],
			]
		case "cross":
			return [
				[
					{ x: 0.5, y: 0.02 },
					{ x: 0.5, y: 0.98 },
				],
				[
					{ x: 0.02, y: 0.5 },
					{ x: 0.98, y: 0.5 },
				],
			]
		case "saltire":
			return [
				[
					{ x: 0.1, y: 0.1 },
					{ x: 0.9, y: 0.9 },
				],
				[
					{ x: 0.9, y: 0.1 },
					{ x: 0.1, y: 0.9 },
				],
			]
		case "twoDots":
			return [
				[
					{ x: 0.3, y: 0.5 },
					{ x: 0.302, y: 0.5 },
				],
				[
					{ x: 0.7, y: 0.5 },
					{ x: 0.702, y: 0.5 },
				],
			]
		case "threeDots":
			return [
				[
					{ x: 0.5, y: 0.2 },
					{ x: 0.502, y: 0.2 },
				],
				[
					{ x: 0.5, y: 0.5 },
					{ x: 0.502, y: 0.5 },
				],
				[
					{ x: 0.5, y: 0.8 },
					{ x: 0.502, y: 0.8 },
				],
			]
		case "smallRing":
			return [
				SHAPE.arc({
					cx: 0.5,
					cy: 0.5,
					rx: 0.16,
					ry: 0.16,
					from: 0,
					to: Math.PI * 2,
				}),
			]
	}
}

function sampleSign({ rng, hand }: GeometricParams): DistinctCandidate<Glyph> {
	const weighted = PRIMITIVES.map((v, i) => ({
		v,
		w: hand.primitiveWeights[i],
	}))
	const first = rng.weightedChoice(weighted) ?? "circle"
	const second =
		rng.random() < 0.55 ? (rng.weightedChoice(weighted) ?? "dot") : null
	const parts = second && second !== first ? [first, second].sort() : [first]
	if (parts.filter((part) => OUTLINES.includes(part)).length > 1) parts.pop()
	const lines = parts.flatMap(primitiveLines)
	const xs = lines.flat().map((point) => point.x)
	const minX = Math.min(...xs)
	const span = Math.max(...xs) - minX
	const strokes: PenStroke[] = lines.map((points) =>
		GLYPH.line(
			SHAPE.fit({
				points,
				box: {
					x: -minX * hand.height,
					y: -hand.height,
					width: hand.height,
					height: hand.height,
				},
			}),
		),
	)
	return {
		key: parts.join("+"),
		value: { strokes, advance: span * hand.height },
	}
}

function sampleHand(rng: SharedRng): GeometricHand {
	return {
		height: rng.uniform(0.7, 0.9),
		direction: rng.random() < 0.6 ? "ltr" : "rtl",
		primitiveWeights: PRIMITIVES.map(() => rng.uniform(0.15, 1)),
		pen: {
			kind: "brush",
			weight: rng.uniform(0.04, 0.055),
			contrast: 0,
			angle: 0,
		},
	}
}

function sample(rng: SharedRng): ScriptSample {
	const hand = sampleHand(rng)
	const signs = GLYPH.alphabet(
		GLYPH.distinct({
			count: TRANSCRIBE.sounds.length,
			attempts: 800,
			sample: () => sampleSign({ rng, hand }),
		}),
	)
	return {
		traits: [
			"geometric",
			"circles, dots and bars",
			hand.direction === "ltr" ? "left-to-right" : "right-to-left",
		],
		letters: GLYPH.labeled({ entries: signs.entries, pen: hand.pen }),
		write: GLYPH.writer({
			pen: hand.pen,
			direction: hand.direction,
			letterGap: 0.18,
			wordGap: 0.55,
			separator: null,
			transcribe: signs.spell,
		}),
	}
}

export const GEOMETRIC = { sample }
