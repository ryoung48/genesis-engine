import { MATH } from "@/model/shared/math/core"
import { PARALLEL } from "@/model/shared/parallel"
import { FARMING_WAY_OF_LIFE } from "@/model/society/farming/way-of-life"
import { MIGRATION } from "@/model/society/migration"
import { TECH_LEVEL } from "@/model/society/tech-level"
import type {
	AgrarianYearsKernelParams,
	FarmingAgeParams,
	FarmsParams,
	FirstYearParams,
	SolveAgrarianYearsParams,
	SolveStartYearParams,
	StartYearParams,
	TargetYearParams,
	TargetYearsParams,
	TimelineAtParams,
	TimelineParams,
} from "@/model/society/tech-level/start-year/types"

// World average TL 0 (leading 0.5, Earth around 10,000 BCE) is the dawn of
// farming, so its target is no farming experience at all.
const FARMING_AGE_TARGET = {
	domain: [0, 0.5, 1, 1.8, 2.35, 3],
	range: [0, 2429, 4050, 4871, 5580, 5997],
}
// Before farming, years back from the planet's first farming, as Earth ran
// back from about 10,000 BCE: world average -0.25 (leading 0.25) is about
// 20,000 BCE, when the Levant's Epipalaeolithic was under way (c. 23,000 cal BP
// on; Maher, Richter and Stock 2012), and -0.5 (leading 0) is about 50,000 BCE,
// after modern humans left Africa about 60,000 years ago (Mellars 2006).
const YEARS_BEFORE_FARMING = {
	domain: [-0.5, -0.25, 0],
	range: [40_000, 10_000, 0],
}
const AGRARIAN_LIMIT = 3
const YEARS_AFTER_AGRARIAN = {
	domain: [3, 3.8, 5, 6, 7.3, 7.8],
	range: [0, 300, 400, 450, 500, 525],
}
const SCAN_STEP_YEARS = 50

function measureFarmingAge({
	farming,
	areaKm2,
	graph,
	year,
	read,
}: FarmingAgeParams): number {
	let people = 0
	let years = 0
	for (let province = 0; province < graph.count; province++) {
		if (graph.desolate[province] || farming.settledYear[province] > year)
			continue
		const at = read({ province, year })
		const count = at.density * areaKm2[province]
		if (!(count > 0)) continue
		const farmYears = Math.max(0, year - farming.adoptionYear[province])
		const herdYears = Math.max(0, year - farming.herdAdoptionYear[province])
		people += count
		years += count * (at.farm * farmYears + at.herd * herdYears)
	}
	return people > 0 ? years / people : 0
}

function farmingAgeAt(params: TimelineAtParams): number {
	return measureFarmingAge({
		...params,
		read: FARMING_WAY_OF_LIFE.reader(params),
	})
}

function farmingAgeMeasure(timeline: TimelineParams): (year: number) => number {
	const read = FARMING_WAY_OF_LIFE.reader(timeline)
	return (year) => measureFarmingAge({ ...timeline, year, read })
}

function settledShareAt({
	farming,
	areaKm2,
	graph,
	year,
}: TimelineAtParams): number {
	let land = 0
	let settled = 0
	for (let province = 0; province < graph.count; province++) {
		if (graph.desolate[province]) continue
		land += areaKm2[province]
		if (farming.settledYear[province] <= year) settled += areaKm2[province]
	}
	return land > 0 ? settled / land : 0
}

function firstYear({ measure, target, from, to }: FirstYearParams): number {
	let previous = from
	for (let year = from; year <= to; year += SCAN_STEP_YEARS) {
		if (measure(year) >= target) {
			let low = previous
			let high = year
			while (high - low > 1) {
				const mid = Math.floor((low + high) / 2)
				if (measure(mid) >= target) high = mid
				else low = mid
			}
			return high
		}
		previous = year
	}
	return to
}

function firstFarmingYear({
	farming,
	graph,
	horizonYear,
}: FarmsParams): number {
	let first = horizonYear
	for (let p = 0; p < graph.count; p++) {
		if (graph.desolate[p]) continue
		for (const year of [farming.adoptionYear[p], farming.herdAdoptionYear[p]])
			if (year !== MIGRATION.sentinel) first = Math.min(first, year)
	}
	return first
}

function farms(params: FarmsParams): boolean {
	return firstFarmingYear(params) !== params.horizonYear
}

function agrarianYear({ horizonYear, ...timeline }: StartYearParams): number {
	return firstYear({
		measure: farmingAgeMeasure(timeline),
		target: MATH.piecewise({ ...FARMING_AGE_TARGET, x: timeline.techLevel }),
		from: firstFarmingYear({ ...timeline, horizonYear }),
		to: horizonYear,
	})
}

function solveStartYear({
	farming,
	areaKm2,
	graph,
	horizonYear,
	techLevel,
	solved,
}: SolveStartYearParams): number {
	const firstFarming = firstFarmingYear({ farming, graph, horizonYear })
	let firstSettled = horizonYear
	let lastSettled: number | null = null
	for (let p = 0; p < graph.count; p++) {
		if (graph.desolate[p]) continue
		const settled = farming.settledYear[p]
		if (settled === MIGRATION.sentinel) continue
		firstSettled = Math.min(firstSettled, settled)
		lastSettled = Math.max(lastSettled ?? settled, settled)
	}
	// A world that never farms has no farming age to reach: it counts from when
	// migration has run its course.
	const hasFarming = farms({ farming, graph, horizonYear })
	if (techLevel < 0)
		return Math.max(
			firstSettled,
			Math.round(
				(hasFarming ? firstFarming : (lastSettled ?? horizonYear)) -
					MATH.piecewise({ ...YEARS_BEFORE_FARMING, x: techLevel }),
			),
		)
	if (!hasFarming) return lastSettled ?? horizonYear
	const agrarianLevel = Math.min(techLevel, AGRARIAN_LIMIT)
	const agrarian =
		solved.get(agrarianLevel) ??
		agrarianYear({
			farming,
			areaKm2,
			graph,
			horizonYear,
			techLevel: agrarianLevel,
		})
	solved.set(agrarianLevel, agrarian)
	return techLevel <= AGRARIAN_LIMIT
		? agrarian
		: Math.round(
				agrarian + MATH.piecewise({ ...YEARS_AFTER_AGRARIAN, x: techLevel }),
			)
}

function startYear(params: StartYearParams): number {
	return solveStartYear({ ...params, solved: new Map() })
}

function agrarianYearsKernel({
	start,
	end,
	levels,
	years,
	...timeline
}: AgrarianYearsKernelParams): void {
	for (let i = start; i < end; i++)
		years[i] = agrarianYear({ ...timeline, techLevel: levels[i] })
}

// The farming-age searches are independent, so each level can take its own
// worker.
function solveAgrarianYears({
	farming,
	areaKm2,
	graph,
	horizonYear,
	levels,
}: SolveAgrarianYearsParams): Map<number, number> {
	const years = PARALLEL.shared(new Int32Array(levels.length))
	PARALLEL.mapItems({
		task: "agrarianYears",
		kernel: agrarianYearsKernel,
		count: levels.length,
		payload: {
			farming: {
				settledYear: PARALLEL.shared(farming.settledYear),
				adoptionYear: PARALLEL.shared(farming.adoptionYear),
				herdAdoptionYear: PARALLEL.shared(farming.herdAdoptionYear),
				forageDensity: PARALLEL.shared(farming.forageDensity),
				farmCapacity: PARALLEL.shared(farming.farmCapacity),
				herdCapacity: PARALLEL.shared(farming.herdCapacity),
				farmFit: PARALLEL.shared(farming.farmFit),
				terraceFit: PARALLEL.shared(farming.terraceFit),
				herdFit: PARALLEL.shared(farming.herdFit),
				herdColonial: PARALLEL.shared(farming.herdColonial),
				farmModern: PARALLEL.shared(farming.farmModern),
			},
			areaKm2: PARALLEL.shared(areaKm2),
			graph: {
				count: graph.count,
				desolate: PARALLEL.shared(graph.desolate),
				adjOffset: PARALLEL.shared(graph.adjOffset),
				adjList: PARALLEL.shared(graph.adjList),
			},
			horizonYear,
			levels,
			years,
		},
	})
	return new Map(levels.map((level, i) => [level, years[i]]))
}

function targetYears({ targets, ...timeline }: TargetYearsParams): number[] {
	const techLevels = targets.map((target) =>
		TECH_LEVEL.averageLevel({ target }),
	)
	const levels = new Set(
		techLevels
			.filter((techLevel) => techLevel >= 0)
			.map((techLevel) => Math.min(techLevel, AGRARIAN_LIMIT)),
	)
	const solved = farms(timeline)
		? solveAgrarianYears({ ...timeline, levels: [...levels] })
		: new Map<number, number>()
	return techLevels.map((techLevel) =>
		solveStartYear({ ...timeline, techLevel, solved }),
	)
}

function targetYear({ target, ...timeline }: TargetYearParams): number {
	return startYear({
		...timeline,
		techLevel: TECH_LEVEL.averageLevel({ target }),
	})
}

export const TECH_START = {
	farms,
	farmingAgeAt,
	settledShareAt,
	startYear,
	targetYear,
	targetYears,
	agrarianYearsKernel,
}
