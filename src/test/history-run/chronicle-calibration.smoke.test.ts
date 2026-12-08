import { readFileSync } from "node:fs"
import { expect, it } from "vitest"
import { CHRONICLE } from "@/model/history/chronicle"
import { CHRONICLE_SNAPSHOT } from "@/model/pipelines/chronicle-snapshot"
import { GENERATE_WORLD } from "@/model/pipelines/generate-world"
import { GOVERNMENT_TABLES } from "@/model/society/government/tables"
import { CHRONICLE_CALIBRATION } from "@/test/history-run/chronicle-calibration"
import type {
	AfterWorldReport,
	SerializableMeasure,
} from "@/test/history-run/chronicle-calibration/types"
import { DEFAULT_WORLD_PARAMS } from "@/ui/genesis/generation/defaults"

const baselineMode = process.env.CHRONICLE_BASELINE === "1"
const afterMode = process.env.CHRONICLE_AFTER === "1"
const STATS = CHRONICLE_CALIBRATION.statsDir
const FIRST_COMPARED_LEVEL = 2.5
const CONTINUATION_SEED = 14963991
const MIDDLE_LEVEL = 4.1
const READ_LEVEL = 3.15
const SIZE_TOLERANCE_PCT = 5
// Owned land is the statehood mask by construction (largest gap measured 0.01 pp); the requested bound was "a few points"
const OWNED_LAND_TOLERANCE_PP = 3
const VASSAL_TARGET = { center: 22, tolerance: 5 }
const OVERLORD_TARGET = { center: 12, tolerance: 4 }
const ALLIED_TARGET = { center: 12, tolerance: 4 }
const COLONY_LAND_TOLERANCE_PP = 5
// Colonies are dropped when the colonizer seat falls below the tribal floor, which chronicle state cannot see; 2 of ~235 chronicle colonies in the measured run
const COLONY_DROP_LIMIT = 3
const FIRST_COLONY_LEVEL = 4.662
const FAMILY_TOLERANCE_PP = 5
const LATENCY_LIMIT_MS = 1000

interface BaselineFile {
	worlds: { seed: number; anchors: SerializableMeasure[] }[]
}

function within({
	value,
	target,
}: {
	value: number
	target: { center: number; tolerance: number }
}): boolean {
	return Math.abs(value - target.center) <= target.tolerance
}

it.skipIf(!baselineMode)(
	"captures today's calibration baseline",
	{ timeout: 3_600_000 },
	() => {
		const worlds: { seed: number; anchors: unknown[] }[] = []
		for (const seed of CHRONICLE_CALIBRATION.worldSeeds) {
			let previousSeats: Int32Array | null = null
			const anchors = CHRONICLE_CALIBRATION.anchors.map((leaderLevel) => {
				const { seats, ...measure } = CHRONICLE_CALIBRATION.measureGenerated({
					seed,
					leaderLevel,
					previousSeats,
				})
				previousSeats = seats
				CHRONICLE_CALIBRATION.log({
					line: `baseline ${seed} ${leaderLevel} error=${measure.sizeErrorPp.toFixed(1)} realms=${measure.realms}/${measure.countTarget} generation=${measure.generationMs.toFixed(0)}ms`,
				})
				return measure
			})
			worlds.push({ seed, anchors })
			CHRONICLE_CALIBRATION.writeStats({
				file: `${STATS}/baseline.json`,
				value: { worlds },
			})
		}
	},
)

it.skipIf(!afterMode)(
	"measures the chronicle against the baseline",
	{ timeout: 3_600_000 },
	() => {
		const baseline = JSON.parse(
			readFileSync(`${STATS}/baseline.json`, "utf8"),
		) as BaselineFile
		const worlds: AfterWorldReport[] = []
		for (const seed of CHRONICLE_CALIBRATION.worldSeeds) {
			const report = CHRONICLE_CALIBRATION.measureWorld({ seed })
			worlds.push(report)
			CHRONICLE_CALIBRATION.log({
				line: `after ${seed} generation=${report.generationMs.toFixed(0)}ms chronicle=${report.chronicleMsMedian.toFixed(0)}ms mean=${CHRONICLE_CALIBRATION.mean({ values: report.anchors.filter((a) => a.leaderLevel >= FIRST_COMPARED_LEVEL).map((a) => a.sizeErrorPp) }).toFixed(1)}`,
			})
		}

		const seed = CONTINUATION_SEED
		const reference = GENERATE_WORLD.generateGenesisWorld({
			params: {
				...DEFAULT_WORLD_PARAMS,
				seed,
				targetTechLevel: 7.8,
				tideLock: null,
			},
		})
		const cache = reference.chronicle!
		const habitability = reference.population!.habitability
		const middleIndex = cache.built.levels.indexOf(MIDDLE_LEVEL)
		const staged = CHRONICLE_SNAPSHOT.generate({
			source: cache.source,
			seed,
			requestedYear: cache.built.years[middleIndex],
			habitability,
			cache: null,
			config: CHRONICLE.defaultConfig,
			timings: [],
		})
		const continued = CHRONICLE_SNAPSHOT.generate({
			source: cache.source,
			seed,
			requestedYear: cache.built.years[cache.built.years.length - 1],
			habitability,
			cache: staged.cache,
			config: CHRONICLE.defaultConfig,
			timings: [],
		})
		const continuationEqual = CHRONICLE_CALIBRATION.logsEqual({
			a: continued.cache.chronicle.log,
			b: cache.chronicle.log,
		})

		const readIndex = cache.built.levels.indexOf(READ_LEVEL)
		const readYear = cache.built.years[readIndex]
		const fresh = GENERATE_WORLD.generateGenesisWorld({
			params: {
				...DEFAULT_WORLD_PARAMS,
				seed,
				targetTechLevel: READ_LEVEL,
				tideLock: null,
			},
		})
		const freshDigest = CHRONICLE_CALIBRATION.stateDigest({
			state: CHRONICLE.stateAt({
				chronicle: fresh.chronicle!.chronicle,
				year: readYear,
			}),
		})
		const readDigest = CHRONICLE_CALIBRATION.stateDigest({
			state: CHRONICLE.stateAt({ chronicle: cache.chronicle, year: readYear }),
		})
		const readSnapshot = CHRONICLE_SNAPSHOT.snapshot({
			chronicle: cache.chronicle,
			source: cache.source,
			seed,
			year: readYear,
			habitability,
		})
		const generatedAssignment = Buffer.from(fresh.nations!.assignment.buffer)
		const readAssignment = Buffer.from(readSnapshot.nations.assignment.buffer)
		const generationEqual =
			freshDigest === readDigest && generatedAssignment.equals(readAssignment)

		const baselineOf = (seedOf: number) =>
			baseline.worlds.find((entry) => entry.seed === seedOf)!.anchors
		const atOrAbove = (level: number) => level >= FIRST_COMPARED_LEVEL
		const sizeRows = worlds[0].anchors.map((anchor, k) => ({
			leaderLevel: anchor.leaderLevel,
			baselineMeanPp: CHRONICLE_CALIBRATION.mean({
				values: worlds.map((w) => baselineOf(w.seed)[k].sizeErrorPp),
			}),
			chronicleMeanPp: CHRONICLE_CALIBRATION.mean({
				values: worlds.map((w) => w.anchors[k].sizeErrorPp),
			}),
			chronicleWorstPp: Math.max(
				...worlds.map((w) => w.anchors[k].sizeErrorPp),
			),
		}))
		const fr11Anchors = sizeRows
			.filter((row) => atOrAbove(row.leaderLevel))
			.every((row) => row.chronicleMeanPp <= row.baselineMeanPp)
		const worldRows = worlds.map((world) => {
			const rows = world.anchors
				.map((anchor, k) => ({ anchor, before: baselineOf(world.seed)[k] }))
				.filter(({ anchor }) => atOrAbove(anchor.leaderLevel))
			return {
				seed: world.seed,
				baselineMeanPp: CHRONICLE_CALIBRATION.mean({
					values: rows.map(({ before }) => before.sizeErrorPp),
				}),
				chronicleMeanPp: CHRONICLE_CALIBRATION.mean({
					values: rows.map(({ anchor }) => anchor.sizeErrorPp),
				}),
			}
		})
		const fr11Worlds = worldRows.every(
			(row) => row.chronicleMeanPp <= row.baselineMeanPp,
		)
		const fr12 = worlds.every((world) =>
			world.anchors.every(
				(anchor) =>
					anchor.realms === anchor.ownedRealms &&
					(anchor.leaderLevel < FIRST_COMPARED_LEVEL
						? anchor.realms === anchor.countTarget
						: Math.abs(anchor.countErrorPct) <= SIZE_TOLERANCE_PCT),
			),
		)
		const fr12Land = worlds.every((world) =>
			world.anchors.every(
				(anchor) =>
					Math.abs(anchor.ownedLandPct - anchor.impliedLandPct) <=
					OWNED_LAND_TOLERANCE_PP,
			),
		)
		const defaultIndex = worlds[0].anchors.findIndex(
			(anchor) => anchor.leaderLevel === READ_LEVEL,
		)
		const tieMeans = {
			vassalPct: CHRONICLE_CALIBRATION.mean({
				values: worlds.map((w) => w.anchors[defaultIndex].ties.vassalPct),
			}),
			overlordPct: CHRONICLE_CALIBRATION.mean({
				values: worlds.map((w) => w.anchors[defaultIndex].ties.overlordPct),
			}),
			alliedPct: CHRONICLE_CALIBRATION.mean({
				values: worlds.map((w) => w.anchors[defaultIndex].ties.alliedPct),
			}),
		}
		const fr13Ties =
			within({ value: tieMeans.vassalPct, target: VASSAL_TARGET }) &&
			within({ value: tieMeans.overlordPct, target: OVERLORD_TARGET }) &&
			within({ value: tieMeans.alliedPct, target: ALLIED_TARGET })
		const colonyRows = worlds.flatMap((world) =>
			world.anchors
				.filter((anchor) => anchor.leaderLevel >= FIRST_COLONY_LEVEL)
				.map((anchor) => ({
					seed: world.seed,
					level: anchor.leaderLevel,
					landPct: anchor.ties.colonyLandPct,
					targetPct:
						100 *
						GOVERNMENT_TABLES.colonialFraction({
							leadingTechLevel: anchor.leaderLevel,
						}),
				})),
		)
		const colonyDropCount = worlds.reduce(
			(sum, world) =>
				sum +
				Object.values(world.colonyDrops).reduce(
					(inner, entry) => inner + entry.dropped,
					0,
				),
			0,
		)
		const fr13Colonies =
			colonyDropCount <= COLONY_DROP_LIMIT &&
			colonyRows.every(
				(row) => row.landPct - row.targetPct <= COLONY_LAND_TOLERANCE_PP,
			)
		const fr13Government = worlds.every((world) =>
			world.anchors
				.filter((anchor) => atOrAbove(anchor.leaderLevel))
				.every((anchor) => anchor.familyTvPp <= FAMILY_TOLERANCE_PP),
		)
		const fr22 = worlds.every((world) =>
			world.anchors.every((anchor) => anchor.identityMismatches === 0),
		)
		const fr3 = worlds.every(
			(world) =>
				world.structure.disconnected === 0 &&
				world.structure.subjectsWithSubjects === 0 &&
				world.structure.endBeforeStart === 0 &&
				world.structure.unmatchedEnds === 0,
		)
		const fr41 = worlds.every(
			(world) => world.chronicleMsMedian < LATENCY_LIMIT_MS,
		)
		const acceptance = {
			"FR1.1 anchor means": fr11Anchors,
			"FR1.1 world means": fr11Worlds,
			"FR1.2 counts": fr12,
			"FR1.2 owned land": fr12Land,
			"FR1.3 tie shares": fr13Ties,
			"FR1.3 colonies": fr13Colonies,
			"FR1.3 government families": fr13Government,
			"FR2.1 continuation": continuationEqual,
			"FR2.1 generation equals read": generationEqual,
			"FR2.2 identity": fr22,
			FR3: fr3,
			"FR4.1 latency": fr41,
		}
		CHRONICLE_CALIBRATION.writeStats({
			file: `${STATS}/after.json`,
			value: {
				acceptance,
				sizeRows,
				worldRows,
				tieMeans,
				colonyRows,
				colonyDropCount,
				readYear,
				worlds,
			},
		})
		expect(acceptance).toEqual(
			Object.fromEntries(Object.keys(acceptance).map((key) => [key, true])),
		)
	},
)
