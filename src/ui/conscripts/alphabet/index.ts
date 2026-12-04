import type { SharedRng } from "@/model/shared/random/rng"
import type {
	AlphabetHand,
	AlphabetParams,
	BowlParams,
	FeatureParams,
	FeatureShape,
	LetterFeature,
	LetterGroup,
} from "@/ui/conscripts/alphabet/types"
import { GLYPH } from "@/ui/conscripts/glyph"
import type { DistinctCandidate, Glyph } from "@/ui/conscripts/glyph/types"
import type { PenStroke } from "@/ui/conscripts/pen/types"
import { SHAPE } from "@/ui/conscripts/shape"
import { TRANSCRIBE } from "@/ui/conscripts/transcribe"
import type { GlyphPoint, ScriptSample } from "@/ui/conscripts/types"

const FEATURES: LetterFeature[] = [
	"stemL",
	"stemC",
	"stemR",
	"barT",
	"barM",
	"barB",
	"diagD",
	"diagU",
	"apex",
	"vee",
	"bowlTop",
	"bowlBottom",
	"bowlFull",
	"ring",
	"cup",
	"arcOpen",
]
const PRIMARIES: Record<LetterGroup, LetterFeature[]> = {
	stem: ["stemL", "stemC", "stemR"],
	round: ["ring", "arcOpen", "cup", "bowlFull"],
	angular: ["apex", "vee", "diagD", "diagU"],
}
const COMPANIONS: Record<LetterGroup, LetterFeature[]> = {
	stem: ["barT", "barM", "barB", "bowlTop", "bowlBottom", "diagD", "diagU"],
	round: ["barM", "stemC", "barT"],
	angular: ["barM", "barT", "barB", "stemC"],
}
const COMPANION_LIMIT: Record<LetterGroup, number> = {
	stem: 2,
	round: 1,
	angular: 1,
}
const SERIF = 0.08

function bowl({ hand, top, bottom }: BowlParams): GlyphPoint[] {
	const w = hand.width
	const mid = (top + bottom) / 2
	const half = (bottom - top) / 2
	return hand.round
		? SHAPE.arc({
				cx: 0,
				cy: mid,
				rx: w,
				ry: half,
				from: -Math.PI / 2,
				to: Math.PI / 2,
			})
		: [
				{ x: 0, y: top },
				{ x: w * 0.85, y: top },
				{ x: w, y: top + half * 0.3 },
				{ x: w, y: bottom - half * 0.3 },
				{ x: w * 0.85, y: bottom },
				{ x: 0, y: bottom },
			]
}

function featureShape({ feature, hand }: FeatureParams): FeatureShape {
	const w = hand.width
	const m = -hand.middle
	const straight = (points: GlyphPoint[]) => ({ points, straight: true })
	const curved = (points: GlyphPoint[]) => ({ points, straight: false })
	switch (feature) {
		case "stemL":
			return straight([
				{ x: 0, y: -1 },
				{ x: 0, y: 0 },
			])
		case "stemC":
			return straight([
				{ x: w / 2, y: -1 },
				{ x: w / 2, y: 0 },
			])
		case "stemR":
			return straight([
				{ x: w, y: -1 },
				{ x: w, y: 0 },
			])
		case "barT":
			return straight([
				{ x: 0, y: -1 },
				{ x: w, y: -1 },
			])
		case "barM":
			return straight([
				{ x: 0, y: m },
				{ x: w, y: m },
			])
		case "barB":
			return straight([
				{ x: 0, y: 0 },
				{ x: w, y: 0 },
			])
		case "diagD":
			return straight([
				{ x: 0, y: -1 },
				{ x: w, y: 0 },
			])
		case "diagU":
			return straight([
				{ x: 0, y: 0 },
				{ x: w, y: -1 },
			])
		case "apex":
			return straight([
				{ x: 0, y: 0 },
				{ x: w / 2, y: -1 },
				{ x: w, y: 0 },
			])
		case "vee":
			return straight([
				{ x: 0, y: -1 },
				{ x: w / 2, y: 0 },
				{ x: w, y: -1 },
			])
		case "bowlTop":
			return curved(bowl({ hand, top: -1, bottom: m }))
		case "bowlBottom":
			return curved(bowl({ hand, top: m, bottom: 0 }))
		case "bowlFull":
			return curved(bowl({ hand, top: -1, bottom: 0 }))
		case "ring":
			return curved(
				hand.round
					? SHAPE.arc({
							cx: w / 2,
							cy: -0.5,
							rx: w / 2,
							ry: 0.5,
							from: 0,
							to: Math.PI * 2,
						})
					: [
							{ x: w * 0.2, y: -1 },
							{ x: w * 0.8, y: -1 },
							{ x: w, y: -0.8 },
							{ x: w, y: -0.2 },
							{ x: w * 0.8, y: 0 },
							{ x: w * 0.2, y: 0 },
							{ x: 0, y: -0.2 },
							{ x: 0, y: -0.8 },
							{ x: w * 0.2, y: -1 },
						],
			)
		case "cup":
			return curved([
				{ x: 0, y: -1 },
				...(hand.round
					? SHAPE.arc({
							cx: w / 2,
							cy: -0.45,
							rx: w / 2,
							ry: 0.45,
							from: Math.PI,
							to: 0,
						})
					: [
							{ x: 0, y: -0.15 },
							{ x: w * 0.15, y: 0 },
							{ x: w * 0.85, y: 0 },
							{ x: w, y: -0.15 },
						]),
				{ x: w, y: -1 },
			])
		case "arcOpen":
			return curved(
				hand.round
					? SHAPE.arc({
							cx: w / 2,
							cy: -0.5,
							rx: w / 2,
							ry: 0.5,
							from: -0.7,
							to: 0.7 - Math.PI * 2,
						})
					: [
							{ x: w, y: -1 },
							{ x: 0, y: -1 },
							{ x: 0, y: 0 },
							{ x: w, y: 0 },
						],
			)
	}
}

function sampleLetter({ rng, hand }: AlphabetParams): DistinctCandidate<Glyph> {
	const weight = (feature: LetterFeature) =>
		hand.featureWeights[FEATURES.indexOf(feature)]
	const pick = (pool: LetterFeature[]) =>
		rng.weightedChoice(pool.map((v) => ({ v, w: weight(v) }))) ?? pool[0]
	const group = rng.choice(Object.keys(COMPANIONS) as LetterGroup[])
	const primary = pick(PRIMARIES[group])
	const features = new Set<LetterFeature>([primary])
	const extras = rng.randint(0, COMPANION_LIMIT[group])
	for (let i = 0; i < extras; i++) features.add(pick(COMPANIONS[group]))
	const shapes = [...features].map((feature) => featureShape({ feature, hand }))
	const strokes: PenStroke[] = shapes.map((shape) => GLYPH.line(shape.points))
	if (hand.serif) {
		for (const shape of shapes.filter((entry) => entry.straight)) {
			for (const end of [
				shape.points[0],
				shape.points[shape.points.length - 1],
			]) {
				if (end.y === -1 || end.y === 0) {
					strokes.push(
						GLYPH.line([
							{ x: end.x - SERIF, y: end.y },
							{ x: end.x + SERIF, y: end.y },
						]),
					)
				}
			}
		}
	}
	return {
		key: [...features].sort().join(","),
		value: {
			strokes: strokes.map((stroke) => ({
				...stroke,
				points: stroke.points.map((point) => ({
					x: point.x - point.y * hand.slant,
					y: point.y,
				})),
			})),
			advance: hand.width,
		},
	}
}

function sampleHand(rng: SharedRng): AlphabetHand {
	const nib = rng.random() < 0.5
	return {
		width: rng.uniform(0.5, 0.75),
		middle: rng.uniform(0.45, 0.6),
		round: rng.random() < 0.65,
		serif: rng.random() < 0.4,
		slant: rng.random() < 0.35 ? rng.uniform(0.1, 0.22) : 0,
		direction: rng.random() < 0.8 ? "ltr" : "rtl",
		featureWeights: FEATURES.map(() => rng.uniform(0.05, 1)),
		pen: nib
			? {
					kind: "nib",
					width: rng.uniform(0.09, 0.12),
					angle: rng.uniform(-0.9, -0.4),
					hairline: 0.015,
				}
			: {
					kind: "brush",
					weight: rng.uniform(0.035, 0.05),
					contrast: rng.uniform(0, 0.3),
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
			"alphabet",
			hand.round ? "rounded bowls" : "boxy bowls",
			hand.serif ? "serifed" : "sans",
			hand.slant > 0 ? "italic" : "upright",
			hand.pen.kind === "nib" ? "pen contrast" : "monoline",
		],
		letters: GLYPH.labeled({
			entries: letters.entries,
			pen: hand.pen,
		}),
		write: GLYPH.writer({
			pen: hand.pen,
			direction: hand.direction,
			letterGap: 0.16,
			wordGap: 0.5,
			separator: null,
			transcribe: letters.spell,
		}),
	}
}

export const ALPHABET = { sample }
