import { CHRONICLE } from "@/model/history/chronicle"
import { STEERING } from "@/model/history/chronicle/steering"
import type {
	Chronicle,
	ChronicleAnchor,
	ChronicleGraph,
} from "@/model/history/chronicle/types"
import type {
	LatticeParams,
	ObjectiveInput,
	RunRulesParams,
} from "@/test/history-run/chronicle-rules/types"

const CHORD = 5
const FIRST_DATE = -200
const DATE_SPACING = 20

function lattice({ count, chord }: LatticeParams): ChronicleGraph {
	const neighbors = Array.from({ length: count }, (): number[] => [])
	for (let p = 0; p < count; p++)
		for (const q of chord
			? [(p + 1) % count, (p + CHORD) % count]
			: p + 1 < count
				? [p + 1]
				: [])
			if (!neighbors[p].includes(q)) {
				neighbors[p].push(q)
				neighbors[q].push(p)
			}
	const adjOffset = new Int32Array(count + 1)
	for (let p = 0; p < count; p++)
		adjOffset[p + 1] = adjOffset[p] + neighbors[p].length
	return {
		count,
		adjOffset,
		adjList: Int32Array.from(neighbors.flat()),
		units: Float64Array.from({ length: count }, (_, p) => 1 + (p % 3)),
		landmassId: new Int32Array(count),
		waterAccess: new Uint8Array(count).fill(2),
		maturity: Float32Array.from({ length: count }, (_, p) => -p),
		capacity: [Float64Array.from({ length: count }, (_, p) => 1 + (p % 3))],
		provinceSeeds: Int32Array.from({ length: count }, (_, p) => p),
		r_xyz: new Float32Array(3 * count),
		maxSpreadRad: 0.1,
	}
}

function anchors(): ChronicleAnchor[] {
	const shares = (values: number[]) => {
		const total = values.reduce((sum, value) => sum + value, 0)
		return values.map((value) => value / total)
	}
	return [
		{
			year: 300,
			leaderLevel: 3.15,
			countTarget: 8,
			shares: shares([0.1, 0.3, 0.3, 0.3, 0, 0, 0, 0, 0, 0, 0]),
		},
		{
			year: 900,
			leaderLevel: 4.1,
			countTarget: 5,
			shares: shares([0, 0.1, 0.2, 0.4, 0.3, 0, 0, 0, 0, 0, 0]),
		},
	]
}

function run({ graph, seed, untilYear }: RunRulesParams): Chronicle {
	return CHRONICLE.run({
		graph,
		statehoodYear: Float64Array.from(
			{ length: graph.count },
			(_, p) => FIRST_DATE + DATE_SPACING * p,
		),
		anchors: anchors(),
		colonialYear: Infinity,
		seed,
		config: CHRONICLE.defaultConfig,
		untilYear,
	})
}

function objective({ hist, total, realms, targets }: ObjectiveInput): number {
	let variation = 0
	let cumulative = 0
	let cumulativeError = 0
	for (let bin = 0; bin < hist.length; bin++) {
		const difference = hist[bin] / total - targets.shares[bin]
		variation += Math.abs(difference)
		cumulative += difference
		if (bin < hist.length - 1) cumulativeError += Math.abs(cumulative)
	}
	return (
		variation / 2 +
		STEERING.cdfWeight * cumulativeError +
		(STEERING.countWeight * Math.abs(realms - targets.count)) / targets.count
	)
}

export const CHRONICLE_RULES = { lattice, run, objective }
