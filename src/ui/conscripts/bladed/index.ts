import type { SharedRng } from "@/model/shared/random/rng"
import type {
	AttachmentParams,
	BladeAttachment,
	BladedHand,
	BladedParams,
	BladeSpine,
	BladeStrokeParams,
	PointAtParams,
	SpineParams,
} from "@/ui/conscripts/bladed/types"
import { GLYPH } from "@/ui/conscripts/glyph"
import type { DistinctCandidate, Glyph } from "@/ui/conscripts/glyph/types"
import type { PenStroke } from "@/ui/conscripts/pen/types"
import { TRANSCRIBE } from "@/ui/conscripts/transcribe"
import type { GlyphPoint, ScriptSample } from "@/ui/conscripts/types"

const HEIGHT = 1.2
const SPINES: BladeSpine[] = ["upright", "diagonal", "bow", "zig"]
const ATTACHMENTS: BladeAttachment[] = [
	"barbLeft",
	"barbRight",
	"crescent",
	"cross",
	"fork",
	"hook",
]
const SLOTS = [0.15, 0.5, 0.85]

function blade({ points, profile }: BladeStrokeParams): PenStroke {
	return { points, smooth: true, profile, weight: 1 }
}

function spinePoints({ spine, width: w }: SpineParams): GlyphPoint[] {
	switch (spine) {
		case "upright":
			return [
				{ x: w * 0.5, y: -HEIGHT },
				{ x: w * 0.45, y: -HEIGHT / 2 },
				{ x: w * 0.5, y: 0 },
			]
		case "diagonal":
			return [
				{ x: w * 0.1, y: 0 },
				{ x: w * 0.55, y: -HEIGHT / 2 },
				{ x: w * 0.9, y: -HEIGHT },
			]
		case "bow":
			return [
				{ x: w * 0.75, y: -HEIGHT },
				{ x: w * 0.15, y: -HEIGHT / 2 },
				{ x: w * 0.75, y: 0 },
			]
		case "zig":
			return [
				{ x: w * 0.2, y: -HEIGHT },
				{ x: w * 0.8, y: -HEIGHT * 0.6 },
				{ x: w * 0.2, y: -HEIGHT * 0.4 },
				{ x: w * 0.8, y: 0 },
			]
	}
}

function pointAt({ points, fraction }: PointAtParams): GlyphPoint {
	const y = -HEIGHT * (1 - fraction)
	for (let i = 0; i < points.length - 1; i++) {
		const a = points[i]
		const b = points[i + 1]
		if ((a.y - y) * (b.y - y) <= 0 && a.y !== b.y) {
			const t = (y - a.y) / (b.y - a.y)
			return { x: a.x + (b.x - a.x) * t, y }
		}
	}
	return points[0]
}

function attachmentStroke({
	attachment,
	at,
	width: w,
}: AttachmentParams): PenStroke[] {
	switch (attachment) {
		case "barbLeft":
			return [
				blade({
					points: [
						at,
						{ x: at.x - w * 0.3, y: at.y - 0.06 },
						{ x: at.x - w * 0.55, y: at.y - 0.22 },
					],
					profile: "spike",
				}),
			]
		case "barbRight":
			return [
				blade({
					points: [
						at,
						{ x: at.x + w * 0.3, y: at.y + 0.04 },
						{ x: at.x + w * 0.55, y: at.y + 0.18 },
					],
					profile: "spike",
				}),
			]
		case "crescent":
			return [
				blade({
					points: [
						at,
						{ x: at.x + w * 0.55, y: at.y - 0.18 },
						{ x: at.x + w * 0.25, y: at.y - 0.45 },
					],
					profile: "blade",
				}),
			]
		case "cross":
			return [
				blade({
					points: [
						{ x: at.x - w * 0.5, y: at.y + 0.06 },
						at,
						{ x: at.x + w * 0.5, y: at.y - 0.06 },
					],
					profile: "blade",
				}),
			]
		case "fork":
			return [
				blade({
					points: [
						at,
						{ x: at.x - w * 0.2, y: at.y - 0.12 },
						{ x: at.x - w * 0.4, y: at.y - 0.3 },
					],
					profile: "spike",
				}),
				blade({
					points: [
						at,
						{ x: at.x + w * 0.2, y: at.y - 0.12 },
						{ x: at.x + w * 0.4, y: at.y - 0.3 },
					],
					profile: "spike",
				}),
			]
		case "hook":
			return [
				blade({
					points: [
						at,
						{ x: at.x - w * 0.35, y: at.y + 0.08 },
						{ x: at.x - w * 0.5, y: at.y - 0.22 },
					],
					profile: "spike",
				}),
			]
	}
}

function sampleLetter({ rng, hand }: BladedParams): DistinctCandidate<Glyph> {
	const w = hand.width
	const spine =
		rng.weightedChoice(
			SPINES.map((v, i) => ({ v, w: hand.spineWeights[i] })),
		) ?? "upright"
	const points = spinePoints({ spine, width: w })
	const attachments = Array.from({ length: rng.randint(1, 3) }, () => ({
		attachment:
			rng.weightedChoice(
				ATTACHMENTS.map((v, i) => ({ v, w: hand.attachmentWeights[i] })),
			) ?? "barbLeft",
		slot: rng.choice(SLOTS),
	}))
	const strokes: PenStroke[] = [
		{ ...blade({ points, profile: "blade" }), smooth: spine !== "zig" },
		...attachments.flatMap(({ attachment, slot }) =>
			attachmentStroke({
				attachment,
				at: pointAt({ points, fraction: slot }),
				width: w,
			}),
		),
	]
	return {
		key: `${spine}|${attachments
			.map((entry) => `${entry.attachment}${entry.slot}`)
			.sort()
			.join(",")}`,
		value: {
			strokes: strokes.map((stroke) => ({
				...stroke,
				points: stroke.points.map((point) => ({
					x: point.x - point.y * hand.lean,
					y: point.y,
				})),
			})),
			advance: w,
		},
	}
}

function sampleHand(rng: SharedRng): BladedHand {
	return {
		width: rng.uniform(0.45, 0.65),
		lean: rng.uniform(-0.12, 0.18),
		spineWeights: SPINES.map(() => rng.uniform(0.2, 1)),
		attachmentWeights: ATTACHMENTS.map(() => rng.uniform(0.1, 1)),
		pen: {
			kind: "brush",
			weight: rng.uniform(0.05, 0.075),
			contrast: 0,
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
			"bladed",
			"tapered points",
			"barbs and crescents",
			hand.lean > 0.05 ? "leaning" : "upright",
		],
		letters: GLYPH.labeled({
			entries: letters.entries,
			pen: hand.pen,
		}),
		write: GLYPH.writer({
			pen: hand.pen,
			direction: "ltr",
			letterGap: 0.14,
			wordGap: 0.5,
			separator: null,
			transcribe: letters.spell,
		}),
	}
}

export const BLADED = { sample }
