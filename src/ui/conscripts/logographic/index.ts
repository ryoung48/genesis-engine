import type { SharedRng } from "@/model/shared/random/rng"
import { RNG } from "@/model/shared/random/rng"
import { GLYPH } from "@/ui/conscripts/glyph"
import type { Glyph } from "@/ui/conscripts/glyph/types"
import type {
	BuildStrokeParams,
	CharacterLayout,
	CharacterStrokesParams,
	ComponentArchetype,
	ComposeParams,
	CornerParams,
	Enclosure,
	LogographicHand,
	LogographicScript,
	MapPointParams,
	PlaceParams,
	SampleRadicalParams,
	SpreadParams,
	StrokeSpec,
} from "@/ui/conscripts/logographic/types"
import type { GlyphRect, PenStroke } from "@/ui/conscripts/pen/types"
import { TRANSCRIBE } from "@/ui/conscripts/transcribe"
import type { GlyphPoint, ScriptSample } from "@/ui/conscripts/types"

const ARCHETYPES: ComponentArchetype[] = [
	"lattice",
	"frame",
	"radiating",
	"dots",
	"hooked",
	"valley",
]
const LAYOUTS: CharacterLayout[] = [
	"single",
	"leftRight",
	"topBottom",
	"enclose",
	"triple",
]
const RADICAL_COUNT = 16
const ENCLOSURE_COUNT = 2
const LEXICON_SIZE = 64
const INVENTORY_SIZE = 26
const LETTER_GAP = 0.18
const WORD_GAP = 0.58
const JITTER = 0.025
const UNIT: GlyphRect = { x: 0, y: 0, width: 1, height: 1 }

const ENCLOSURES: Enclosure[] = [
	{
		specs: [
			{ kind: "shu", from: { x: 0.1, y: 0.1 }, to: { x: 0.1, y: 0.92 } },
			{ kind: "hengZhe", from: { x: 0.1, y: 0.1 }, to: { x: 0.9, y: 0.92 } },
			{ kind: "heng", from: { x: 0.1, y: 0.92 }, to: { x: 0.9, y: 0.92 } },
		],
		inner: { x: 0.24, y: 0.24, width: 0.52, height: 0.56 },
	},
	{
		specs: [
			{ kind: "heng", from: { x: 0.16, y: 0.12 }, to: { x: 0.92, y: 0.12 } },
			{ kind: "pie", from: { x: 0.18, y: 0.12 }, to: { x: 0.04, y: 0.94 } },
		],
		inner: { x: 0.3, y: 0.28, width: 0.62, height: 0.64 },
	},
	{
		specs: [
			{ kind: "shu", from: { x: 0.1, y: 0.1 }, to: { x: 0.1, y: 0.94 } },
			{ kind: "hengZheGou", from: { x: 0.1, y: 0.1 }, to: { x: 0.9, y: 0.92 } },
		],
		inner: { x: 0.24, y: 0.26, width: 0.52, height: 0.62 },
	},
	{
		specs: [
			{ kind: "heng", from: { x: 0.1, y: 0.1 }, to: { x: 0.9, y: 0.1 } },
			{ kind: "shuZhe", from: { x: 0.1, y: 0.1 }, to: { x: 0.92, y: 0.9 } },
		],
		inner: { x: 0.26, y: 0.24, width: 0.64, height: 0.54 },
	},
]

function spread({ rng, count, lo, hi }: SpreadParams): number[] {
	return Array.from(
		{ length: count },
		(_, i) => lo + ((hi - lo) * (i + 0.5)) / count + rng.uniform(-0.04, 0.04),
	)
}

function lattice(rng: SharedRng): StrokeSpec[] {
	const ys = spread({ rng, count: rng.randint(1, 3), lo: 0.12, hi: 0.88 })
	const xs = spread({ rng, count: rng.randint(1, 2), lo: 0.28, hi: 0.72 })
	const specs: StrokeSpec[] = ys.map((y, i) => {
		const full = i === ys.length - 1 || rng.random() < 0.55
		return {
			kind: "heng",
			from: { x: full ? 0.08 : rng.uniform(0.18, 0.3), y },
			to: { x: full ? 0.92 : rng.uniform(0.7, 0.82), y },
		}
	})
	for (const x of xs) {
		let top = rng.random() < 0.5 ? 0.05 : ys[0]
		let bottom = rng.random() < 0.5 ? 0.95 : ys[ys.length - 1]
		if (bottom - top < 0.3) {
			top = 0.05
			bottom = 0.95
		}
		specs.push({
			kind: bottom > 0.9 && rng.random() < 0.35 ? "shuGou" : "shu",
			from: { x, y: top },
			to: { x, y: bottom },
		})
	}
	if (rng.random() < 0.3) {
		specs.push({
			kind: "dian",
			from: { x: 0.46, y: 0 },
			to: { x: 0.54, y: 0.08 },
		})
	}
	return specs
}

function frame(rng: SharedRng): StrokeSpec[] {
	const left = 0.14
	const right = 0.86
	const top = 0.14
	const bottom = 0.86
	const specs: StrokeSpec[] = [
		{ kind: "shu", from: { x: left, y: top }, to: { x: left, y: bottom } },
		{ kind: "hengZhe", from: { x: left, y: top }, to: { x: right, y: bottom } },
		{ kind: "heng", from: { x: left, y: bottom }, to: { x: right, y: bottom } },
	]
	if (rng.random() < 0.5) {
		specs.push({
			kind: "heng",
			from: { x: left, y: 0.5 },
			to: { x: right, y: 0.5 },
		})
	}
	if (rng.random() < 0.3) {
		specs.push({
			kind: "shu",
			from: { x: 0.5, y: top },
			to: { x: 0.5, y: bottom },
		})
	}
	return specs
}

function radiating(rng: SharedRng): StrokeSpec[] {
	const top = rng.uniform(0.25, 0.38)
	const specs: StrokeSpec[] = []
	if (rng.random() < 0.8) {
		specs.push({
			kind: "heng",
			from: { x: 0.08, y: top },
			to: { x: 0.92, y: top },
		})
	}
	specs.push(
		{ kind: "shu", from: { x: 0.5, y: 0.04 }, to: { x: 0.5, y: 0.96 } },
		{ kind: "pie", from: { x: 0.47, y: top + 0.04 }, to: { x: 0.08, y: 0.8 } },
		{ kind: "na", from: { x: 0.53, y: top + 0.04 }, to: { x: 0.86, y: 0.78 } },
	)
	return specs
}

function dots(rng: SharedRng): StrokeSpec[] {
	if (rng.random() < 0.5) {
		return [
			{ kind: "dian", from: { x: 0.38, y: 0.08 }, to: { x: 0.5, y: 0.2 } },
			{ kind: "dian", from: { x: 0.32, y: 0.38 }, to: { x: 0.44, y: 0.5 } },
			{ kind: "ti", from: { x: 0.28, y: 0.92 }, to: { x: 0.6, y: 0.62 } },
		]
	}
	const specs: StrokeSpec[] = [0.14, 0.38, 0.62, 0.86].map((x) => ({
		kind: "dian",
		from: { x: x - 0.05, y: 0.78 },
		to: { x: x + 0.05, y: 0.9 },
	}))
	specs.push({
		kind: "heng",
		from: { x: 0.12, y: 0.35 },
		to: { x: 0.88, y: 0.35 },
	})
	if (rng.random() < 0.6) {
		specs.push({
			kind: "shu",
			from: { x: 0.5, y: 0.08 },
			to: { x: 0.5, y: 0.62 },
		})
	}
	return specs
}

function hooked(rng: SharedRng): StrokeSpec[] {
	const specs: StrokeSpec[] = [
		{ kind: "heng", from: { x: 0.12, y: 0.18 }, to: { x: 0.88, y: 0.18 } },
		rng.random() < 0.5
			? { kind: "shuGou", from: { x: 0.52, y: 0.18 }, to: { x: 0.52, y: 0.92 } }
			: {
					kind: "hengZheGou",
					from: { x: 0.18, y: 0.45 },
					to: { x: 0.8, y: 0.92 },
				},
	]
	if (rng.random() < 0.5) {
		specs.push({
			kind: "heng",
			from: { x: 0.2, y: 0.58 },
			to: { x: 0.8, y: 0.58 },
		})
	}
	return specs
}

function valley(rng: SharedRng): StrokeSpec[] {
	const specs: StrokeSpec[] = [
		{ kind: "shuZhe", from: { x: 0.14, y: 0.35 }, to: { x: 0.86, y: 0.86 } },
		{ kind: "shu", from: { x: 0.86, y: 0.35 }, to: { x: 0.86, y: 0.86 } },
	]
	if (rng.random() < 0.7) {
		specs.push({
			kind: "shu",
			from: { x: 0.5, y: 0.08 },
			to: { x: 0.5, y: 0.86 },
		})
	}
	return specs
}

const COMPONENTS: Record<ComponentArchetype, (rng: SharedRng) => StrokeSpec[]> =
	{ lattice, frame, radiating, dots, hooked, valley }

function sampleRadical({ rng, hand }: SampleRadicalParams): StrokeSpec[] {
	const archetype =
		rng.weightedChoice(
			ARCHETYPES.map((v, i) => ({ v, w: hand.archetypeWeights[i] })),
		) ?? "lattice"
	return COMPONENTS[archetype](rng).map((spec) => ({
		...spec,
		from: {
			x: spec.from.x + rng.uniform(-JITTER, JITTER),
			y: spec.from.y + rng.uniform(-JITTER, JITTER),
		},
		to: {
			x: spec.to.x + rng.uniform(-JITTER, JITTER),
			y: spec.to.y + rng.uniform(-JITTER, JITTER),
		},
	}))
}

function mapPoint({ point, box }: MapPointParams): GlyphPoint {
	return { x: box.x + point.x * box.width, y: box.y + point.y * box.height }
}

function place({ specs, box }: PlaceParams): StrokeSpec[] {
	return specs.map((spec) => ({
		kind: spec.kind,
		from: mapPoint({ point: spec.from, box }),
		to: mapPoint({ point: spec.to, box }),
	}))
}

function compose({ rng, script, box, depth }: ComposeParams): StrokeSpec[] {
	const { hand, radicals, enclosures } = script
	const layout: CharacterLayout =
		depth >= 2 || (depth > 0 && rng.random() > hand.complexity)
			? "single"
			: (rng.weightedChoice(
					LAYOUTS.map((v, i) => ({ v, w: hand.layoutWeights[i] })),
				) ?? "single")
	const radical = () => rng.choice(radicals)
	const sub = ({ x, y, width, height }: GlyphRect) => ({
		x: box.x + x * box.width,
		y: box.y + y * box.height,
		width: width * box.width,
		height: height * box.height,
	})
	switch (layout) {
		case "single":
			return place({
				specs: radical(),
				box: sub({ x: 0.04, y: 0.04, width: 0.92, height: 0.92 }),
			})
		case "leftRight": {
			const split = rng.uniform(0.3, 0.46)
			return [
				...place({
					specs: radical(),
					box: sub({ x: 0, y: 0.02, width: split, height: 0.96 }),
				}),
				...compose({
					rng,
					script,
					box: sub({ x: split + 0.05, y: 0, width: 0.95 - split, height: 1 }),
					depth: depth + 1,
				}),
			]
		}
		case "topBottom": {
			const split = rng.uniform(0.3, 0.46)
			return [
				...place({
					specs: radical(),
					box: sub({ x: 0.04, y: 0, width: 0.92, height: split }),
				}),
				...compose({
					rng,
					script,
					box: sub({ x: 0, y: split + 0.05, width: 1, height: 0.95 - split }),
					depth: depth + 1,
				}),
			]
		}
		case "enclose": {
			const enclosure = rng.choice(enclosures)
			return [
				...place({ specs: enclosure.specs, box }),
				...compose({
					rng,
					script,
					box: sub(enclosure.inner),
					depth: depth + 2,
				}),
			]
		}
		case "triple":
			return [
				...place({
					specs: radical(),
					box: sub({ x: 0, y: 0.04, width: 0.28, height: 0.92 }),
				}),
				...place({
					specs: radical(),
					box: sub({ x: 0.33, y: 0, width: 0.3, height: 1 }),
				}),
				...place({
					specs: radical(),
					box: sub({ x: 0.68, y: 0.04, width: 0.32, height: 0.92 }),
				}),
			]
	}
}

function corners({ points, round }: CornerParams) {
	if (!round || points.length < 3) return { points, smooth: false }
	const out: GlyphPoint[] = [points[0]]
	for (let i = 1; i < points.length - 1; i++) {
		const prev = points[i - 1]
		const corner = points[i]
		const next = points[i + 1]
		const inLength = Math.hypot(corner.x - prev.x, corner.y - prev.y) || 1
		const outLength = Math.hypot(next.x - corner.x, next.y - corner.y) || 1
		const radius = Math.min(0.06, inLength * 0.4, outLength * 0.4)
		out.push(
			{
				x: corner.x - ((corner.x - prev.x) / inLength) * radius,
				y: corner.y - ((corner.y - prev.y) / inLength) * radius,
			},
			{
				x: corner.x + ((next.x - corner.x) / outLength) * radius,
				y: corner.y + ((next.y - corner.y) / outLength) * radius,
			},
		)
	}
	out.push(points[points.length - 1])
	return { points: out, smooth: true }
}

function buildStroke({ spec, hand, weight }: BuildStrokeParams): PenStroke {
	const { from, to } = spec
	const dx = to.x - from.x
	const dy = to.y - from.y
	const scale = Math.hypot(dx, dy)
	const even = hand.roundCorners
	const angled = (points: GlyphPoint[]) =>
		corners({ points, round: hand.roundCorners })
	const hook = { x: to.x - 0.08 * scale, y: to.y - 0.07 * scale }
	switch (spec.kind) {
		case "heng":
			return {
				points: [from, { x: to.x, y: to.y - hand.tilt * dx }],
				smooth: false,
				profile: even ? "even" : "press",
				weight,
			}
		case "shu":
			return {
				points: [from, to],
				smooth: false,
				profile: even ? "even" : "press",
				weight,
			}
		case "pie": {
			const bend = hand.curvature * 0.25
			const mid = {
				x: from.x + dx * (0.5 - bend),
				y: from.y + dy * (0.5 + bend * 0.6),
			}
			return {
				points: [from, mid, to],
				smooth: true,
				profile: even ? "even" : "taperEnd",
				weight,
			}
		}
		case "na": {
			const bend = hand.curvature * 0.12
			const mid = {
				x: from.x + dx * (0.5 - bend),
				y: from.y + dy * (0.5 + bend),
			}
			const tail = {
				x: to.x + 0.1 * scale * hand.curvature,
				y: to.y + 0.01 * scale,
			}
			return {
				points: [from, mid, to, tail],
				smooth: true,
				profile: even ? "even" : "flare",
				weight,
			}
		}
		case "dian":
			return {
				points: [from, to],
				smooth: false,
				profile: even ? "even" : "dot",
				weight,
			}
		case "ti":
			return {
				points: [from, to],
				smooth: false,
				profile: even ? "even" : "taperEnd",
				weight,
			}
		case "hengZhe":
			return {
				...angled([from, { x: to.x, y: from.y - hand.tilt * dx }, to]),
				profile: even ? "even" : "press",
				weight,
			}
		case "shuZhe":
			return {
				...angled([
					from,
					{ x: from.x, y: to.y },
					{ x: to.x, y: to.y - hand.tilt * dx },
				]),
				profile: even ? "even" : "press",
				weight,
			}
		case "shuGou":
			return {
				...angled([from, to, hook]),
				profile: even ? "even" : "hook",
				weight,
			}
		case "hengZheGou":
			return {
				...angled([from, { x: to.x, y: from.y - hand.tilt * dx }, to, hook]),
				profile: even ? "even" : "hook",
				weight,
			}
	}
}

function characterStrokes({
	specs,
	hand,
}: CharacterStrokesParams): PenStroke[] {
	const weight = Math.min(1, Math.max(0.55, 1.2 - 0.03 * specs.length))
	return specs.map((spec) => buildStroke({ spec, hand, weight }))
}

function sampleHand(rng: SharedRng): LogographicHand {
	const angular = rng.random() < 0.3
	const seal = !angular && rng.random() < 0.25
	return {
		tilt: rng.uniform(0, 0.12),
		curvature: angular ? 0 : rng.uniform(0.3, 1),
		roundCorners: seal,
		complexity: rng.uniform(0.15, 0.6),
		archetypeWeights: ARCHETYPES.map(() => rng.uniform(0.1, 1)),
		layoutWeights: LAYOUTS.map((layout) =>
			layout === "single" ? rng.uniform(0.05, 0.25) : rng.uniform(0.2, 1),
		),
		pen: {
			kind: "brush",
			weight: rng.uniform(0.026, 0.046),
			contrast: seal ? 0 : rng.uniform(0.2, 0.7),
			angle: rng.uniform(-0.15, 0.35),
		},
	}
}

function traits(hand: LogographicHand): string[] {
	return [
		hand.roundCorners
			? "seal-like"
			: hand.curvature === 0
				? "angular"
				: "brushed",
		hand.pen.contrast > 0.45 ? "high contrast" : "even weight",
		hand.complexity > 0.4 ? "dense" : "open",
	]
}

function sample(rng: SharedRng): ScriptSample {
	const hand = sampleHand(rng)
	const script: LogographicScript = {
		hand,
		radicals: Array.from({ length: RADICAL_COUNT }, () =>
			sampleRadical({ rng, hand }),
		),
		enclosures: rng.sample(ENCLOSURES, ENCLOSURE_COUNT),
	}
	const lexicon = Array.from({ length: LEXICON_SIZE }, () =>
		compose({ rng, script, box: UNIT, depth: 0 }),
	)
	const salt = rng.randint(1, 1_000_000_000)
	const indexOf = (key: string) =>
		RNG.seedStringToNumber(`${salt}:${key}`) % LEXICON_SIZE
	const glyphAt = (index: number): Glyph => ({
		strokes: characterStrokes({ specs: lexicon[index], hand }),
		advance: 1,
	})
	const labels = new Map<number, string>()
	for (const onset of ["", ...TRANSCRIBE.consonants]) {
		for (const nucleus of TRANSCRIBE.vowels) {
			const index = indexOf(onset + nucleus)
			if (!labels.has(index)) labels.set(index, onset + nucleus)
		}
	}
	const transcribe = (text: string) =>
		TRANSCRIBE.words(text).map((word) =>
			TRANSCRIBE.syllables(word).map((unit) =>
				glyphAt(indexOf(unit.onset + unit.nucleus + unit.coda)),
			),
		)
	return {
		traits: traits(hand),
		letters: GLYPH.labeled({
			entries: [...labels.entries()]
				.sort(([a], [b]) => a - b)
				.slice(0, INVENTORY_SIZE)
				.map(([index, label]) => ({ label, glyph: glyphAt(index) })),
			pen: hand.pen,
		}),
		write: GLYPH.writer({
			pen: hand.pen,
			direction: "ltr",
			letterGap: LETTER_GAP,
			wordGap: WORD_GAP,
			separator: null,
			transcribe,
		}),
	}
}

export const LOGOGRAPHIC = { sample }
