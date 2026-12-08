import { appendFileSync, mkdirSync, writeFileSync } from "node:fs"
import { dirname } from "node:path"
import { DISTRIBUTION_TARGETS } from "@/model/history/sim/nations/calibration"
import { DISTRIBUTION_PROJECTION } from "@/model/history/sim/nations/calibration/projection"
import { GENERATE_WORLD } from "@/model/pipelines/generate-world"
import { MATH } from "@/model/shared/math/core"
import { TIMING } from "@/model/shared/timing"
import { GOVERNMENT_CATALOG } from "@/model/society/government"
import { GOVERNMENT_TABLES } from "@/model/society/government/tables"
import type {
	AnchorMeasure,
	BinOfParams,
	CalibrationYearParams,
	FamilyErrorParams,
	FamilyErrorResult,
	LogProgressParams,
	MeanParams,
	MeasureAnchorParams,
	SerializableMeasure,
	SizeBin,
	SizeErrorParams,
	SizeErrorResult,
	WorldMeasureParams,
	WriteStatsParams,
} from "@/test/history-run/chronicle-calibration/types"
import { DEFAULT_WORLD_PARAMS } from "@/ui/genesis/generation/defaults"

const STATS_DIR = "stats/chronicle"
const PROGRESS_LOG = `${STATS_DIR}/progress.log`

const WORLD_SEEDS = [14963991, 1234567, 7654321, 271828, 31415926]
const ANCHORS = [1.472, 2.5, 2.855, 3.15, 3.296, 4.1, 4.404, 4.662, 6.19, 7.8]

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

const CALIBRATION_YEARS = {
	domain: [0.5, 1.4, 2, 2.5, 2.855, 3.15, 3.296, 4.1, 4.404, 4.662, 6.19, 7.8],
	range: [
		-10000, -3000, -1000, 2, 476, 867, 1066, 1500, 1600, 1701, 1914, 2025,
	],
}

function calibrationYear({ leaderLevel }: CalibrationYearParams): number {
	return Math.round(MATH.piecewise({ ...CALIBRATION_YEARS, x: leaderLevel }))
}

function binOf({ units }: BinOfParams): number {
	const whole = Math.max(1, Math.round(units))
	const bin = BINS.findIndex(({ low, high }) => whole >= low && whole <= high)
	return bin < 0 ? BINS.length - 1 : bin
}

function mean({ values }: MeanParams): number {
	return values.length === 0
		? 0
		: values.reduce((sum, value) => sum + value, 0) / values.length
}

function sizeError({
	areaKm2,
	assignment,
	seatOf,
	leaderLevel,
}: SizeErrorParams): SizeErrorResult {
	const sizes = new Map<number, number>()
	let totalUnits = 0
	for (let p = 0; p < assignment.length; p++) {
		const nation = assignment[p]
		if (nation < 0) continue
		const units = areaKm2[p] / 10000
		totalUnits += units
		sizes.set(seatOf[nation], (sizes.get(seatOf[nation]) ?? 0) + units)
	}
	if (totalUnits <= 0)
		return { realms: 0, countTarget: 0, errorPp: 0, maxUnits: 0, totalUnits }
	const projected = DISTRIBUTION_PROJECTION.projectComponent({
		capacity: Math.max(1, Math.round(totalUnits)),
		profile: DISTRIBUTION_TARGETS.profile({
			year: calibrationYear({ leaderLevel }),
		}),
	})
	const target = new Float64Array(BINS.length)
	let targetTotal = 0
	for (const size of projected.sizes) {
		target[binOf({ units: size })] += size
		targetTotal += size
	}
	const actual = new Float64Array(BINS.length)
	let maxUnits = 0
	for (const size of sizes.values()) {
		actual[binOf({ units: size })] += size
		maxUnits = Math.max(maxUnits, Math.round(size))
	}
	let total = 0
	for (let b = 0; b < BINS.length; b++)
		total += Math.abs(actual[b] / totalUnits - target[b] / targetTotal)
	return {
		realms: sizes.size,
		countTarget: projected.sizes.length,
		errorPp: 50 * total,
		maxUnits,
		totalUnits,
	}
}

function familyError({
	nations,
	leaderLevel,
}: FamilyErrorParams): FamilyErrorResult {
	const shares: Record<string, number> = {}
	const targets: Record<string, number> = {}
	for (const { column, share } of GOVERNMENT_TABLES.familyShares({
		leadingTechLevel: leaderLevel,
	}))
		targets[column] = share / 100
	let colonizers = 0
	for (let n = 0; n < nations.count; n++) {
		const family = GOVERNMENT_CATALOG.familyOfIndex(
			nations.governmentType?.[nations.seeds[n]] ?? 0,
		)
		shares[family] = (shares[family] ?? 0) + 1 / Math.max(1, nations.count)
		if ((nations.nationColonizer?.[n] ?? -1) >= 0) colonizers++
	}
	const families = new Set([...Object.keys(shares), ...Object.keys(targets)])
	let total = 0
	for (const family of families)
		total += Math.abs((shares[family] ?? 0) - (targets[family] ?? 0))
	return { shares, targets, tvPp: 50 * total, colonizers }
}

function measureAnchor({
	leaderLevel,
	areaKm2,
	nations,
	previousSeats,
}: MeasureAnchorParams): AnchorMeasure {
	const seatOf = Int32Array.from(nations.seeds)
	const size = sizeError({
		areaKm2,
		assignment: nations.assignment,
		seatOf,
		leaderLevel,
	})
	const family = familyError({ nations, leaderLevel })
	const seats = Int32Array.from(nations.assignment, (nation) =>
		nation >= 0 ? nations.seeds[nation] : -1,
	)
	let both = 0
	let kept = 0
	if (previousSeats)
		for (let p = 0; p < seats.length; p++)
			if (previousSeats[p] >= 0 && seats[p] >= 0) {
				both += areaKm2[p]
				if (previousSeats[p] === seats[p]) kept += areaKm2[p]
			}
	return {
		leaderLevel,
		realms: size.realms,
		countTarget: size.countTarget,
		countErrorPct:
			size.countTarget > 0
				? (100 * (size.realms - size.countTarget)) / size.countTarget
				: 0,
		sizeErrorPp: size.errorPp,
		maxUnits: size.maxUnits,
		seatRetentionPct: previousSeats && both > 0 ? (100 * kept) / both : null,
		familyShares: family.shares,
		familyTargets: family.targets,
		familyTvPp: family.tvPp,
		colonizers: family.colonizers,
		seats,
	}
}

function measureGenerated({
	seed,
	leaderLevel,
	previousSeats,
}: WorldMeasureParams): SerializableMeasure & { seats: Int32Array } {
	const world = GENERATE_WORLD.generateGenesisWorld({
		params: {
			...DEFAULT_WORLD_PARAMS,
			seed,
			targetTechLevel: leaderLevel,
			tideLock: null,
		},
	})
	const measure = measureAnchor({
		leaderLevel,
		areaKm2: world.provinces!.areaKm2!,
		nations: world.nations!,
		previousSeats,
	})
	const flat = TIMING.flatten(world.timings)
	const stage = (name: string) =>
		flat.find((entry) => entry.Stage === name)?.ms ?? 0
	return {
		...measure,
		societyMs: stage("Society"),
		generationMs: stage("Generation"),
	}
}

function writeStats({ file, value }: WriteStatsParams): void {
	mkdirSync(dirname(file), { recursive: true })
	writeFileSync(file, JSON.stringify(value, null, 1))
}

function log({ line }: LogProgressParams): void {
	mkdirSync(STATS_DIR, { recursive: true })
	appendFileSync(PROGRESS_LOG, `${new Date().toISOString()} ${line}\n`)
}

export const CHRONICLE_CALIBRATION = {
	statsDir: STATS_DIR,
	worldSeeds: WORLD_SEEDS,
	anchors: ANCHORS,
	bins: BINS,
	calibrationYear,
	binOf,
	mean,
	sizeError,
	familyError,
	measureAnchor,
	measureGenerated,
	writeStats,
	log,
}
