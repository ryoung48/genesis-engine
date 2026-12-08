import { createHash } from "node:crypto"
import { appendFileSync, mkdirSync, writeFileSync } from "node:fs"
import { dirname } from "node:path"
import { CHRONICLE } from "@/model/history/chronicle"
import { CHRONICLE_LOG } from "@/model/history/chronicle/log"
import { CHRONICLE_REALMS } from "@/model/history/chronicle/realms"
import { DISTRIBUTION_TARGETS } from "@/model/history/sim/nations/calibration"
import { DISTRIBUTION_PROJECTION } from "@/model/history/sim/nations/calibration/projection"
import { CHRONICLE_SNAPSHOT } from "@/model/pipelines/chronicle-snapshot"
import { GENERATE_WORLD } from "@/model/pipelines/generate-world"
import { TIMING } from "@/model/shared/timing"
import { GOVERNMENT_CATALOG } from "@/model/society/government"
import { GOVERNMENT_TABLES } from "@/model/society/government/tables"
import type {
	AfterWorldReport,
	AnchorMeasure,
	BinOfParams,
	ColonyDrops,
	ColonyDropsParams,
	EventStatsParams,
	FamilyErrorParams,
	FamilyErrorResult,
	FinalColonizersParams,
	LogProgressParams,
	LogsEqualParams,
	MaskAtParams,
	MeanParams,
	MeasureAnchorParams,
	MeasureWorldParams,
	MedianParams,
	SerializableMeasure,
	SizeBin,
	SizeErrorParams,
	SizeErrorResult,
	StateBytesParams,
	StructureCheck,
	StructureParams,
	TieShares,
	TiesParams,
	VariantParams,
	VariantReport,
	WorldMeasureParams,
	WriteStatsParams,
} from "@/test/history-run/chronicle-calibration/types"
import { DEFAULT_WORLD_PARAMS } from "@/ui/genesis/generation/defaults"

const STATS_DIR = "stats/chronicle"
const PROGRESS_LOG = `${STATS_DIR}/progress.log`

const WORLD_SEEDS = [14963991, 1234567, 7654321, 271828, 31415926]
const COLONY_LEVELS = [4.662, 6.19, 7.8]
const SAMPLES_PER_INTERVAL = 20
const TIMING_RUNS = 5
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

function maskAt({ statehoodYear, year }: MaskAtParams): Uint8Array {
	return Uint8Array.from(statehoodYear, (date) => (date <= year ? 1 : 0))
}

function sizeError({
	areaKm2,
	assignment,
	statehoodMask,
	leaderLevel,
}: SizeErrorParams): SizeErrorResult {
	const sizes = new Map<number, number>()
	let totalUnits = 0
	let ownedArea = 0
	let impliedArea = 0
	let landArea = 0
	for (let p = 0; p < assignment.length; p++) {
		landArea += areaKm2[p]
		if (statehoodMask[p]) impliedArea += areaKm2[p]
		const nation = assignment[p]
		if (nation < 0) continue
		const units = areaKm2[p] / 10000
		totalUnits += units
		ownedArea += areaKm2[p]
		sizes.set(nation, (sizes.get(nation) ?? 0) + units)
	}
	const ownedLandPct = (100 * ownedArea) / landArea
	const impliedLandPct = (100 * impliedArea) / landArea
	if (totalUnits <= 0)
		return {
			realms: 0,
			ownedLandPct,
			impliedLandPct,
			countTarget: 0,
			errorPp: 0,
			maxUnits: 0,
			totalUnits,
		}
	const projected = DISTRIBUTION_PROJECTION.projectComponent({
		capacity: Math.max(1, Math.round(impliedArea / 10000)),
		profile: DISTRIBUTION_TARGETS.profile({
			year: DISTRIBUTION_TARGETS.calibrationYear({ leaderLevel }),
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
		ownedLandPct,
		impliedLandPct,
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
	for (let n = 0; n < nations.count; n++)
		if ((nations.nationColonizer?.[n] ?? -1) >= 0) colonizers++
	const sovereign = nations.count - colonizers
	for (let n = 0; n < nations.count; n++) {
		if ((nations.nationColonizer?.[n] ?? -1) >= 0) continue
		const family = GOVERNMENT_CATALOG.familyOfIndex(
			nations.governmentType?.[nations.seeds[n]] ?? 0,
		)
		shares[family] = (shares[family] ?? 0) + 1 / Math.max(1, sovereign)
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
	statehoodMask,
	previousSeats,
}: MeasureAnchorParams): AnchorMeasure {
	const size = sizeError({
		areaKm2,
		assignment: nations.assignment,
		statehoodMask,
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
		realms: nations.count,
		ownedRealms: size.realms,
		ownedLandPct: size.ownedLandPct,
		impliedLandPct: size.impliedLandPct,
		countTarget: size.countTarget,
		countErrorPct:
			size.countTarget > 0
				? (100 * (nations.count - size.countTarget)) / size.countTarget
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
		statehoodMask: maskAt({
			statehoodYear: world.chronicle!.chronicle.statehoodYear,
			year: world.chronicle!.year,
		}),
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

function median({ values }: MedianParams): number {
	const sorted = values.slice().sort((a, b) => a - b)
	return sorted[Math.floor(sorted.length / 2)] ?? 0
}

function ties({ state }: TiesParams): TieShares {
	const { realms } = state
	const allied = new Set<number>()
	for (const key of state.alliances) {
		const [a, b] = CHRONICLE_REALMS.pairMembers({ key })
		allied.add(a)
		allied.add(b)
	}
	let living = 0
	let vassals = 0
	let overlords = 0
	let colonies = 0
	let colonyProvinces = 0
	let provinces = 0
	for (let realm = 0; realm < realms.count; realm++) {
		if (!realms.alive[realm]) continue
		provinces += realms.provinces[realm]
		if (realms.tie[realm] === CHRONICLE_REALMS.colonyTie)
			colonyProvinces += realms.provinces[realm]
		living++
		if (realms.tie[realm] === CHRONICLE_REALMS.vassalTie) vassals++
		if (realms.tie[realm] === CHRONICLE_REALMS.colonyTie) colonies++
		if (realms.subjects[realm] > 0) overlords++
	}
	const pct = (value: number) => (living > 0 ? (100 * value) / living : 0)
	return {
		vassalPct: pct(vassals),
		overlordPct: pct(overlords),
		alliedPct: pct(allied.size),
		colonyPct: pct(colonies),
		colonyCount: colonies,
		colonyLandPct: provinces > 0 ? (100 * colonyProvinces) / provinces : 0,
	}
}

function structure({ chronicle, years }: StructureParams): StructureCheck {
	const { graph, log } = chronicle
	let disconnected = 0
	let subjectsWithSubjects = 0
	for (const year of years) {
		const state = CHRONICLE.stateAt({ chronicle, year })
		const { realms } = state
		for (let realm = 0; realm < realms.count; realm++) {
			if (!realms.alive[realm]) continue
			if (
				CHRONICLE_REALMS.members({ state, graph, realm }).length !==
				realms.provinces[realm]
			)
				disconnected++
			if (realms.overlord[realm] >= 0 && realms.subjects[realm] > 0)
				subjectsWithSubjects++
		}
	}
	const started = new Map<string, number>()
	let endBeforeStart = 0
	let unmatchedEnds = 0
	const close = (key: string, date: number) => {
		const start = started.get(key)
		if (start === undefined) unmatchedEnds++
		else if (date < start) endBeforeStart++
		started.delete(key)
	}
	for (const event of CHRONICLE_LOG.events({ log })) {
		const pair = `${Math.min(event.a, event.b)}:${Math.max(event.a, event.b)}`
		if (event.kind === "alliance-start")
			started.set(`alliance:${pair}`, event.date)
		else if (event.kind === "alliance-end")
			close(`alliance:${pair}`, event.date)
		else if (event.kind === "vassal-start")
			started.set(`vassal:${event.a}`, event.date)
		else if (event.kind === "vassal-end") close(`vassal:${event.a}`, event.date)
		else if (event.kind === "colony-start")
			started.set(`colony:${event.a}`, event.date)
		else if (event.kind === "colony-end") close(`colony:${event.a}`, event.date)
		else if (event.kind === "war-start") started.set("war", event.date)
		else if (event.kind === "war-end") close("war", event.date)
	}
	return {
		disconnected,
		subjectsWithSubjects,
		endBeforeStart,
		unmatchedEnds,
		sampledYears: years.length,
	}
}

function logsEqual({ a, b }: LogsEqualParams): boolean {
	return (
		a.startYear === b.startYear &&
		a.stepYears === b.stepYears &&
		[a.kinds, a.a, a.b, a.c, a.dates, a.groups, a.stepStart].every(
			(column, i) => {
				const other = [b.kinds, b.a, b.b, b.c, b.dates, b.groups, b.stepStart][
					i
				]
				return (
					column.length === other.length &&
					column.every((value, index) => value === other[index])
				)
			},
		)
	)
}

function stateDigest({ state }: StateBytesParams): string {
	const hash = createHash("sha1")
	hash.update(Buffer.from(state.owner.buffer))
	hash.update(JSON.stringify(state.realms))
	hash.update(JSON.stringify([...state.attitudes].sort((x, y) => x[0] - y[0])))
	hash.update(JSON.stringify([...state.alliances].sort((x, y) => x - y)))
	return hash.digest("hex")
}

function eventStats({ log }: EventStatsParams) {
	const byKind: Record<string, number> = {}
	let wars = 0
	let inconclusive = 0
	const inconclusiveCode = CHRONICLE_LOG.outcomes.indexOf("inconclusive")
	for (let index = 0; index < log.kinds.length; index++) {
		const kind = CHRONICLE_LOG.kinds[log.kinds[index]]
		byKind[kind] = (byKind[kind] ?? 0) + 1
		if (kind === "war-end") {
			wars++
			if (log.c[index] === inconclusiveCode) inconclusive++
		}
	}
	return { byKind, inconclusiveShare: wars > 0 ? inconclusive / wars : 0 }
}

function variant({ name, chronicle, config }: VariantParams): VariantReport {
	const startedAt = performance.now()
	const run = CHRONICLE.run({
		graph: chronicle.graph,
		statehoodYear: chronicle.statehoodYear,
		anchors: chronicle.anchors,
		colonialYear: chronicle.colonialYear,
		seed: chronicle.seed,
		config,
		untilYear: chronicle.anchors[chronicle.anchors.length - 1].year,
	})
	const ms = performance.now() - startedAt
	const areaKm2 = Float32Array.from(run.graph.units, (units) => units * 10000)
	const errors = run.anchors.map((anchor) => {
		const state = CHRONICLE.stateAt({ chronicle: run, year: anchor.year })
		return {
			size: sizeError({
				areaKm2,
				assignment: state.owner,
				statehoodMask: maskAt({
					statehoodYear: chronicle.statehoodYear,
					year: anchor.year,
				}),
				leaderLevel: anchor.leaderLevel,
			}),
		}
	})
	return {
		name,
		errorsPp: errors.map(({ size }) => size.errorPp),
		meanPp: mean({
			values: errors
				.filter((_, k) => run.anchors[k].leaderLevel >= 2.5)
				.map(({ size }) => size.errorPp),
		}),
		realms: errors.map(({ size }) => size.realms),
		ms,
	}
}

function finalColonizerCount({ nations }: FinalColonizersParams): number {
	return Array.from(nations?.nationColonizer ?? []).filter((c) => c >= 0).length
}

function colonyDrops({ seed, leaderLevel }: ColonyDropsParams): ColonyDrops {
	const world = GENERATE_WORLD.generateGenesisWorld({
		params: {
			...DEFAULT_WORLD_PARAMS,
			seed,
			targetTechLevel: leaderLevel,
			tideLock: null,
		},
	})
	const cache = world.chronicle
	if (!cache) throw new Error("World has no chronicle")
	const state = CHRONICLE.stateAt({
		chronicle: cache.chronicle,
		year: cache.built.years[cache.built.levels.indexOf(leaderLevel)],
	})
	const chronicle = ties({ state }).colonyCount
	const final = finalColonizerCount({ nations: world.nations })
	return { chronicle, final, dropped: chronicle - final }
}

function measureWorld({ seed }: MeasureWorldParams): AfterWorldReport {
	const startedAt = performance.now()
	const world = GENERATE_WORLD.generateGenesisWorld({
		params: {
			...DEFAULT_WORLD_PARAMS,
			seed,
			targetTechLevel: ANCHORS[ANCHORS.length - 1],
			tideLock: null,
		},
	})
	const generationMs = performance.now() - startedAt
	const colonyReport: Record<string, ColonyDrops> = Object.fromEntries(
		COLONY_LEVELS.map((leaderLevel) => [
			String(leaderLevel),
			colonyDrops({ seed, leaderLevel }),
		]),
	)
	const cache = world.chronicle
	if (!cache || !world.population || !world.provinces?.areaKm2)
		throw new Error("World has no chronicle")
	const { chronicle, source, built } = cache
	let previousSeats: Int32Array | null = null
	let previousIdentity = new Map<number, string>()
	const anchors = built.levels.flatMap((leaderLevel, k) => {
		if (leaderLevel < ANCHORS[0]) return []
		const snapshot = CHRONICLE_SNAPSHOT.snapshot({
			chronicle,
			source,
			seed,
			year: built.years[k],
			habitability: world.population!.habitability,
		})
		const { seats, ...measure } = measureAnchor({
			leaderLevel,
			areaKm2: world.provinces!.areaKm2!,
			nations: snapshot.nations,
			statehoodMask: maskAt({
				statehoodYear: chronicle.statehoodYear,
				year: built.years[k],
			}),
			previousSeats,
		})
		previousSeats = seats
		const identity = new Map<number, string>()
		let identityMismatches = 0
		snapshot.realmOf.forEach((realm, nation) => {
			const signature = `${snapshot.nations.seeds[nation]}:${snapshot.nations.nameSeeds[nation]}:${[0, 1, 2].map((c) => snapshot.nations.colors[3 * nation + c]).join(",")}`
			identity.set(realm, signature)
			const before = previousIdentity.get(realm)
			if (before !== undefined && before !== signature) identityMismatches++
		})
		previousIdentity = identity
		return [
			{
				...measure,
				year: built.years[k],
				ties: ties({ state: snapshot.state }),
				identityMismatches,
			},
		]
	})
	const years: number[] = []
	const edges = [chronicle.log.startYear, ...built.years]
	for (let i = 1; i < edges.length; i++)
		for (let j = 0; j < SAMPLES_PER_INTERVAL; j++)
			years.push(
				edges[i - 1] +
					((edges[i] - edges[i - 1]) * (j + 0.5)) / SAMPLES_PER_INTERVAL,
			)
	const runs: number[] = []
	for (let run = 0; run < TIMING_RUNS; run++) {
		const t0 = performance.now()
		CHRONICLE.run({
			graph: chronicle.graph,
			statehoodYear: chronicle.statehoodYear,
			anchors: chronicle.anchors,
			colonialYear: chronicle.colonialYear,
			seed,
			config: chronicle.config,
			untilYear: built.years[built.years.length - 1],
		})
		runs.push(performance.now() - t0)
	}
	const stats = eventStats({ log: chronicle.log })
	return {
		seed,
		generationMs,
		chronicleMsRuns: runs,
		chronicleMsMedian: median({ values: runs }),
		steps: chronicle.log.stepStart.length,
		eventCount: chronicle.log.kinds.length,
		eventsByKind: stats.byKind,
		inconclusiveWarShare: stats.inconclusiveShare,
		anchors,
		colonyDrops: colonyReport,
		structure: structure({ chronicle, years }),
		variants: [
			variant({
				name: "secession-off",
				chronicle,
				config: { ...chronicle.config, secessionShare: 0 },
			}),
			variant({
				name: "step-25",
				chronicle,
				config: { ...chronicle.config, stepYears: 25 },
			}),
		],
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
	binOf,
	mean,
	maskAt,
	sizeError,
	ties,
	familyError,
	measureAnchor,
	measureGenerated,
	measureWorld,
	logsEqual,
	structure,
	stateDigest,
	median,
	writeStats,
	log,
}
