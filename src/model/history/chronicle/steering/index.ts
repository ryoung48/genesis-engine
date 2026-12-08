import type {
	AcceptParams,
	BinOfParams,
	DeltaParams,
	GovernmentDeltaParams,
	GovernmentObjectiveParams,
	ObjectiveParams,
	SizeBin,
	SteeringTargets,
	TargetsAtParams,
	WeightParams,
	YearLevelParams,
} from "@/model/history/chronicle/steering/types"
import { MATH } from "@/model/shared/math/core"

const TEMPERATURE = 5e-5
const CDF_WEIGHT = 0.5
const COUNT_WEIGHT = 1
const COUNT_SMALL_UNITS = 1000
const HOLD_SHARE = 0.25

const BINS: SizeBin[] = [
	{ low: 1, high: 1 },
	{ low: 2, high: 4 },
	{ low: 5, high: 9 },
	{ low: 10, high: 24 },
	{ low: 25, high: 49 },
	{ low: 50, high: 100 },
	{ low: 101, high: 175 },
	{ low: 176, high: 300 },
	{ low: 301, high: 500 },
	{ low: 501, high: 800 },
	{ low: 801, high: Infinity },
]

function binOf({ area }: BinOfParams): number {
	const units = Math.max(1, Math.round(area))
	for (let bin = BINS.length - 1; bin > 0; bin--)
		if (units >= BINS[bin].low) return bin
	return 0
}

function levelAt({ anchors, year }: YearLevelParams): number {
	return MATH.piecewise({
		domain: anchors.map((anchor) => anchor.year),
		range: anchors.map((anchor) => anchor.leaderLevel),
		x: year,
	})
}

function targetsAt({ anchors, year }: TargetsAtParams): SteeringTargets {
	const next = anchors.findIndex((anchor) => anchor.year >= year)
	const k = next < 0 ? anchors.length - 1 : next
	const from = anchors[Math.max(0, k - 1)]
	const to = anchors[k]
	const t =
		to.year > from.year
			? MATH.clamp({
					value:
						(year - from.year) / ((to.year - from.year) * (1 - HOLD_SHARE)),
					lo: 0,
					hi: 1,
				})
			: 1
	return {
		shares: Float64Array.from(
			from.shares,
			(share, bin) => (1 - t) * share + t * to.shares[bin],
		),
		count: Math.exp(
			MATH.piecewise({
				domain: anchors.map((anchor) => anchor.year),
				range: anchors.map((anchor) => Math.log(anchor.countTarget)),
				x: year,
			}),
		),
		level: levelAt({ anchors, year }),
		scratch: new Float64Array(BINS.length),
	}
}

function objective({ hist, total, realms, targets }: ObjectiveParams): number {
	let variation = 0
	let cumulative = 0
	let cumulativeError = 0
	for (let bin = 0; bin < BINS.length; bin++) {
		const difference = hist[bin] / total - targets.shares[bin]
		variation += Math.abs(difference)
		cumulative += difference
		if (bin < BINS.length - 1) cumulativeError += Math.abs(cumulative)
	}
	return (
		variation / 2 +
		CDF_WEIGHT * cumulativeError +
		(COUNT_WEIGHT *
			(1 + COUNT_SMALL_UNITS / total) *
			Math.abs(realms - targets.count)) /
			targets.count
	)
}

function delta({ state, targets, changes, realmDelta }: DeltaParams): number {
	if (state.ownedTotal <= 0) return 0
	const { scratch } = targets
	scratch.set(state.hist)
	let total = state.ownedTotal
	for (const { before, after } of changes) {
		if (before > 0) scratch[binOf({ area: before })] -= before
		if (after > 0) scratch[binOf({ area: after })] += after
		total += after - before
	}
	return (
		objective({
			hist: scratch,
			total,
			realms: state.living + realmDelta,
			targets,
		}) -
		objective({
			hist: state.hist,
			total: state.ownedTotal,
			realms: state.living,
			targets,
		})
	)
}

function exponent({ delta: change }: WeightParams): number {
	return -change / TEMPERATURE
}

function accept({ delta: change, random }: AcceptParams): boolean {
	return random() < Math.exp(Math.min(0, exponent({ delta: change })))
}

function governmentObjective({
	counts,
	shares,
}: GovernmentObjectiveParams): number {
	const total = counts.slice(0, shares.length).reduce((sum, n) => sum + n, 0)
	if (total <= 0) return 0
	return (
		shares.reduce(
			(sum, share, family) => sum + Math.abs(counts[family] / total - share),
			0,
		) / 2
	)
}

function governmentDelta({
	counts,
	shares,
	from,
	to,
}: GovernmentDeltaParams): number {
	const after = counts.slice()
	if (from < shares.length) after[from]--
	if (to < shares.length) after[to]++
	return (
		governmentObjective({ counts: after, shares }) -
		governmentObjective({ counts, shares })
	)
}

export const STEERING = {
	temperature: TEMPERATURE,
	cdfWeight: CDF_WEIGHT,
	countWeight: COUNT_WEIGHT,
	bins: BINS,
	binCount: BINS.length,
	binOf,
	levelAt,
	targetsAt,
	delta,
	exponent,
	accept,
	governmentDelta,
}
