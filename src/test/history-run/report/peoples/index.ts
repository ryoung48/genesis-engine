import { TERRAIN } from "@/model/history/sim/engine/terrain"
import type { GenesisWorld } from "@/model/pipelines/types"
import type { StageTiming } from "@/model/shared/timing/types"
import { FARMING_WAY_OF_LIFE } from "@/model/society/farming/way-of-life"
import type {
	LanguageShiftReport,
	LayerSummaryParams,
	PeoplesLayerReport,
	PeoplesReport,
	PeoplesReportParams,
} from "@/test/history-run/report/peoples/types"
import { REPORT_STATISTICS } from "@/test/history-run/report/statistics"

const SIZE_BINS = [
	{ label: "1-4", max: 4 },
	{ label: "5-9", max: 9 },
	{ label: "10-24", max: 24 },
	{ label: "25-49", max: 49 },
	{ label: "50-99", max: 99 },
	{ label: "100+", max: Number.POSITIVE_INFINITY },
]
const ROUGH_TOPOGRAPHY = new Set(["mountains"])
const ROUGH_VEGETATION = new Set(["desert", "jungle"])
const TOP_GROUPS = 5
const TIMED_STAGE = /culture|heritage|peoples|language/i

function layerSummary({
	assignment,
	inhabited,
}: LayerSummaryParams): PeoplesLayerReport {
	const sizeOf = new Map<number, number>()
	let total = 0
	for (let province = 0; province < assignment.length; province++) {
		if (!inhabited[province] || assignment[province] < 0) continue
		sizeOf.set(
			assignment[province],
			(sizeOf.get(assignment[province]) ?? 0) + 1,
		)
		total++
	}
	const sizes = [...sizeOf.values()]
	const landShareBySize: Record<string, number> = {}
	for (const bin of SIZE_BINS) landShareBySize[bin.label] = 0
	for (const size of sizes) {
		const bin = SIZE_BINS.find((entry) => size <= entry.max)
		if (bin) landShareBySize[bin.label] += size / Math.max(1, total)
	}
	return {
		count: sizes.length,
		provincesPerGroup: REPORT_STATISTICS.sizeDistribution({ sizes }),
		landShareBySize,
		topFiveShare:
			sizes
				.toSorted((a, b) => b - a)
				.slice(0, TOP_GROUPS)
				.reduce((a, b) => a + b, 0) / Math.max(1, total),
	}
}

function flatten(timings: StageTiming[]): StageTiming[] {
	return timings.flatMap((entry) => [entry, ...flatten(entry.children)])
}

function languageShift(world: GenesisWorld): LanguageShiftReport {
	const { cultures, heritages, languages, languageShift: shift } = world
	if (!cultures || !heritages || !languages || !shift)
		throw new Error("World has no language shift")
	const heritagesOfArea = Array.from(
		{ length: languages.count },
		(): Set<number> => new Set(),
	)
	for (let culture = 0; culture < cultures.count; culture++)
		heritagesOfArea[languages.assignment[culture]].add(
			heritages.assignment[culture],
		)
	const crossHeritageLanguages = heritagesOfArea.filter(
		(spoken) => spoken.size > 1,
	).length
	return {
		cultures: shift.cultureCount,
		areasBefore: shift.areaCountBefore,
		areas: languages.count,
		eligible: shift.eligibleCount,
		shifted: shift.shifts.length,
		shiftedShare: shift.shifts.length / Math.max(1, shift.cultureCount),
		eligibleShare: shift.eligibleCount / Math.max(1, shift.cultureCount),
		pressure: REPORT_STATISTICS.summarize(shift.eligiblePressures),
		shiftedPressure: REPORT_STATISTICS.summarize(
			shift.shifts.map((entry) => entry.pressure),
		),
		crossHeritageLanguages,
		crossHeritageShare: crossHeritageLanguages / Math.max(1, languages.count),
	}
}

function summarize({ world, layers }: PeoplesReportParams): PeoplesReport {
	const { provinces, population, cultures, farming } = world
	if (!provinces || !population || !cultures || !farming)
		throw new Error("World has no peoples")
	const inhabited = Uint8Array.from(population.population, (people) =>
		people > 0 ? 1 : 0,
	)
	const terrain = TERRAIN.provinceTerrain({
		topography: world.topography,
		vegetation: world.vegetation,
		seeds: provinces.seeds,
	})
	const rough = Uint8Array.from({ length: provinces.count }, (_, province) => {
		const labels = TERRAIN.labels({
			topography: terrain.topography[province],
			vegetation: terrain.vegetation[province],
		})
		return ROUGH_TOPOGRAPHY.has(labels.topography) ||
			ROUGH_VEGETATION.has(labels.vegetation)
			? 1
			: 0
	})
	const wayOfLife = FARMING_WAY_OF_LIFE.wayOfLife({
		farming,
		graph: provinces,
		year: population.startYear,
		leaderLevel: world.params.targetTechLevel,
	})
	const mode = (province: number) =>
		FARMING_WAY_OF_LIFE.modeOf({ field: wayOfLife, province })
	const edges = { all: 0, rough: 0, livelihood: 0 }
	const borders = { all: 0, rough: 0, livelihood: 0 }
	for (let a = 0; a < provinces.count; a++) {
		if (!inhabited[a]) continue
		for (let j = provinces.adjOffset[a]; j < provinces.adjOffset[a + 1]; j++) {
			const b = provinces.adjList[j]
			if (b <= a || !inhabited[b]) continue
			const isRough = rough[a] || rough[b] ? 1 : 0
			const isLivelihood = mode(a) !== mode(b) ? 1 : 0
			edges.all++
			edges.rough += isRough
			edges.livelihood += isLivelihood
			if (cultures.assignment[a] === cultures.assignment[b]) continue
			borders.all++
			borders.rough += isRough
			borders.livelihood += isLivelihood
		}
	}
	const ratio = (border: number, all: number) =>
		borders.all > 0 && all > 0
			? border / borders.all / (all / edges.all)
			: Number.NaN
	const timings: Record<string, number> = {}
	for (const entry of flatten(world.timings ?? []))
		if (TIMED_STAGE.test(entry.Stage)) timings[entry.Stage] = entry.ms
	return {
		languageShift: languageShift(world),
		inhabitedProvinces: inhabited.reduce((sum, value) => sum + value, 0),
		layers: Object.fromEntries(
			layers.map((layer) => [
				layer.name,
				layerSummary({ assignment: layer.assignment, inhabited }),
			]),
		),
		cultureBorderRoughRatio: ratio(borders.rough, edges.rough),
		cultureBorderLivelihoodRatio: ratio(borders.livelihood, edges.livelihood),
		timings,
	}
}

export const PEOPLES_REPORT = { summarize, languageShift }
