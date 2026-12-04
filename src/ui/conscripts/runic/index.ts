import type { SharedRng } from "@/model/shared/random/rng"
import { GLYPH } from "@/ui/conscripts/glyph"
import type { DistinctCandidate, Glyph } from "@/ui/conscripts/glyph/types"
import type { PenStroke } from "@/ui/conscripts/pen/types"
import type {
	RuneBranch,
	RuneSeparator,
	RunicHand,
	RunicParams,
} from "@/ui/conscripts/runic/types"
import { TRANSCRIBE } from "@/ui/conscripts/transcribe"
import type { ScriptSample } from "@/ui/conscripts/types"

const HEIGHT = 1.2
const BRANCHES: RuneBranch[] = ["up", "down", "chevron", "cross", "left"]
const SEPARATORS: RuneSeparator[] = ["dots", "cross", "none"]
const SLOTS = [0, 0.3, 0.6, 0.9]

function sampleRune({ rng, hand }: RunicParams): DistinctCandidate<Glyph> {
	const w = hand.width
	const twin = rng.random() < hand.twinStaves
	const branches = Array.from({ length: rng.randint(1, twin ? 2 : 3) }, () => ({
		kind:
			rng.weightedChoice(
				BRANCHES.map((v, i) => ({ v, w: hand.branchWeights[i] })),
			) ?? "up",
		slot: rng.choice(SLOTS),
	}))
	const strokes: PenStroke[] = [
		GLYPH.line([
			{ x: 0, y: -HEIGHT },
			{ x: 0, y: 0 },
		]),
	]
	if (twin) {
		strokes.push(
			GLYPH.line([
				{ x: w, y: -HEIGHT },
				{ x: w, y: 0 },
			]),
		)
	}
	const s = hand.slope
	for (const { kind, slot } of branches) {
		const y = -HEIGHT + slot
		switch (kind) {
			case "up":
				strokes.push(
					GLYPH.line([
						{ x: 0, y: y + s },
						{ x: w, y },
					]),
				)
				break
			case "down":
				strokes.push(
					GLYPH.line([
						{ x: 0, y },
						{ x: w, y: y + s },
					]),
				)
				break
			case "chevron":
				strokes.push(
					GLYPH.line([
						{ x: 0, y },
						{ x: w * 0.8, y: y + s },
						{ x: 0, y: y + s * 2 },
					]),
				)
				break
			case "cross":
				strokes.push(
					GLYPH.line([
						{ x: 0, y },
						{ x: w, y: y + s * 1.5 },
					]),
					GLYPH.line([
						{ x: w, y },
						{ x: 0, y: y + s * 1.5 },
					]),
				)
				break
			case "left":
				strokes.push(
					GLYPH.line([
						{ x: 0, y },
						{ x: -w * 0.7, y: y + s },
					]),
				)
				break
		}
	}
	const clamped = strokes.map((stroke) => ({
		...stroke,
		points: stroke.points.map((point) => ({
			x: point.x,
			y: Math.min(0, Math.max(-HEIGHT, point.y)),
		})),
	}))
	const left = branches.some((branch) => branch.kind === "left") ? w * 0.7 : 0
	return {
		key: `${twin}|${branches
			.map((branch) => `${branch.kind}${branch.slot}`)
			.sort()
			.join(",")}`,
		value: {
			strokes: GLYPH.translate({ strokes: clamped, x: left, y: 0 }),
			advance: w + left,
		},
	}
}

function separatorGlyph(separator: RuneSeparator): Glyph | null {
	switch (separator) {
		case "dots":
			return {
				strokes: [GLYPH.dot({ x: 0, y: -0.8 }), GLYPH.dot({ x: 0, y: -0.4 })],
				advance: 0,
			}
		case "cross":
			return {
				strokes: [
					GLYPH.line([
						{ x: -0.08, y: -0.68 },
						{ x: 0.08, y: -0.52 },
					]),
					GLYPH.line([
						{ x: 0.08, y: -0.68 },
						{ x: -0.08, y: -0.52 },
					]),
				],
				advance: 0,
			}
		case "none":
			return null
	}
}

function sampleHand(rng: SharedRng): RunicHand {
	return {
		width: rng.uniform(0.4, 0.6),
		slope: rng.uniform(0.25, 0.45),
		twinStaves: rng.uniform(0, 0.35),
		direction: rng.random() < 0.7 ? "ltr" : "rtl",
		separator: rng.choice(SEPARATORS),
		branchWeights: BRANCHES.map(() => rng.uniform(0.1, 1)),
		pen: {
			kind: "brush",
			weight: rng.uniform(0.04, 0.06),
			contrast: 0,
			angle: 0,
		},
	}
}

function sample(rng: SharedRng): ScriptSample {
	const hand = sampleHand(rng)
	const runes = GLYPH.alphabet(
		GLYPH.distinct({
			count: TRANSCRIBE.sounds.length,
			attempts: 600,
			sample: () => sampleRune({ rng, hand }),
		}),
	)
	const separator = separatorGlyph(hand.separator)
	return {
		traits: [
			"carved staves",
			hand.direction === "ltr" ? "left-to-right" : "right-to-left",
			hand.separator === "none"
				? "spaced words"
				: `${hand.separator} word dividers`,
		],
		letters: GLYPH.labeled({
			entries: runes.entries,
			pen: hand.pen,
		}),
		write: GLYPH.writer({
			pen: hand.pen,
			direction: hand.direction,
			letterGap: 0.18,
			wordGap: separator ? 0.2 : 0.5,
			separator,
			transcribe: runes.spell,
		}),
	}
}

export const RUNIC = { sample }
