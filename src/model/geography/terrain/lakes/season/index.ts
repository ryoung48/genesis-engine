import { ENDORHEIC } from "@/model/geography/terrain/endorheic"
import { GROUNDWATER_CONFIG } from "@/model/geography/terrain/groundwater-config"
import { LAKES } from "@/model/geography/terrain/lakes"
import type {
	ClassifyLakeSeasonsParams,
	GenesisLakeSeasons,
	LakeSeason,
	LakeYear,
	LakeYearParams,
} from "@/model/geography/terrain/lakes/season/types"
import { UNITS } from "@/model/shared/units"

const MONTHS = 12
const SEASONS: readonly LakeSeason[] = ["permanent", "seasonal", "drying"]

// Natural lakes rise and fall about 0.22 m from season to season and reservoirs about 0.86 m (Cooley et al. 2021,
// ICESat-2), so a swing under a metre is an ordinary permanent lake whatever its depth
const MIN_SWING_M = 1
// In a bowl whose area grows with the square of its depth, a fall of a fifth of the mean depth leaves about 13% of the
// bed dry at low water: water there only some months, the Global Surface Water dataset's seasonal water
const SEASONAL_DEPTH_SHARE = 0.2
// The mesh holds no lake depth, so it comes from area: mean depth grows with area to the power 0.2 (Cael, Heathcote and
// Seekell 2017). 25 m at 10,000 km² puts Lake Victoria (about 60,000 km²) at 36 m against its 40 m
const DEPTH_AT_REF_M = 25
const DEPTH_REF_M2 = 1e10
const DEPTH_EXPONENT = 0.2
// A lake with no outlet in dry land is shallow: Lake Chad is at most about 2 m deep
const NO_OUTLET_DEPTH_M = 2
// An open lake spills over its outlet as over a broad-crested weir, Q = 1.7 · b · h^1.5 in SI units, where the outlet is
// as wide as its river: b = 13.4 · Q^0.46 for the Mississippi basin's channels (HESS 18, 4883, 2014)
const WEIR_COEFFICIENT = 1.7
const WIDTH_COEFFICIENT = 13.4
const WIDTH_EXPONENT = 0.46
const STEPS_PER_MONTH = 30
const SPIN_UP_YEARS = 5

function code(season: LakeSeason): number {
	return SEASONS.indexOf(season) + 1
}

function of(value: number): LakeSeason | null {
	return SEASONS[value - 1] ?? null
}

function empty(numRegions: number): GenesisLakeSeasons {
	return {
		lakeSeason: new Uint8Array(numRegions),
		lakeHigh: new Uint8Array(numRegions),
		lakeLow: new Uint8Array(numRegions),
		lakeSwingM: new Float32Array(numRegions),
	}
}

function lakeYear({
	netM3,
	areaM2,
	secondsPerMonth,
	outlet,
}: LakeYearParams): LakeYear {
	const levels = new Float64Array(MONTHS)
	let meanM3 = 0
	for (let m = 0; m < MONTHS; m++) meanM3 += netM3[m] / MONTHS
	if (outlet && meanM3 > 0) {
		const meanM3s = meanM3 / secondsPerMonth
		const width = WIDTH_COEFFICIENT * meanM3s ** WIDTH_EXPONENT
		let h = (meanM3s / (WEIR_COEFFICIENT * width)) ** (2 / 3)
		const dt = secondsPerMonth / STEPS_PER_MONTH
		for (let year = 0; year <= SPIN_UP_YEARS; year++)
			for (let m = 0; m < MONTHS; m++) {
				let sum = 0
				for (let k = 0; k < STEPS_PER_MONTH; k++) {
					const outM3s = h > 0 ? WEIR_COEFFICIENT * width * h ** 1.5 : 0
					h += ((netM3[m] / secondsPerMonth - outM3s) * dt) / areaM2
					sum += h
				}
				levels[m] = sum / STEPS_PER_MONTH
			}
	} else {
		let stored = 0
		for (let pass = 0; pass < 2; pass++)
			for (let m = 0; m < MONTHS; m++) {
				stored += netM3[m] - meanM3
				levels[m] = stored / areaM2
			}
	}
	let high = 0
	let low = 0
	for (let m = 1; m < MONTHS; m++) {
		if (levels[m] > levels[high]) high = m
		if (levels[m] < levels[low]) low = m
	}
	return { swingM: levels[high] - levels[low], high, low }
}

function classify({
	mesh,
	planetRadiusKm,
	secondsPerYear,
	elevation,
	rainfallMonthly,
	petMonthly,
	flow,
	flowMonthly,
	basinId,
	basinTerminal,
	lakeKind,
	regulation,
	out,
}: ClassifyLakeSeasonsParams): void {
	const N = mesh.numRegions
	const { adjOffset, adjList } = mesh
	const areaKm2 = UNITS.regionAreasKm2({ mesh, planetRadiusKm })
	const secondsPerMonth = secondsPerYear / MONTHS
	const layout = ENDORHEIC.layout({ basinId, elevation })
	const isLake = (r: number) =>
		lakeKind[r] !== LAKES.kindCode.none && lakeKind[r] !== LAKES.kindCode.pan
	const seen = new Uint8Array(N)
	const inflow = new Float64Array(MONTHS)
	const netM3 = new Float64Array(MONTHS)
	for (let start = 0; start < N; start++) {
		if (seen[start] || !isLake(start)) continue
		const cells: number[] = []
		const stack = [start]
		seen[start] = 1
		while (stack.length > 0) {
			const r = stack.pop() as number
			cells.push(r)
			for (let j = adjOffset[r]; j < adjOffset[r + 1]; j++) {
				const nb = adjList[j]
				if (seen[nb] || !isLake(nb)) continue
				seen[nb] = 1
				stack.push(nb)
			}
		}

		const counts = new Map<number, number>()
		for (const r of cells)
			if (basinId[r] >= 0)
				counts.set(basinId[r], (counts.get(basinId[r]) ?? 0) + 1)
		let bid = -1
		let most = 0
		for (const [id, count] of counts)
			if (count > most) {
				bid = id
				most = count
			}
		const terminal = bid >= 0 && basinTerminal[bid] === 1
		let source = cells[0]
		if (terminal) source = layout.lowest[bid]
		else
			for (const r of bid >= 0 ? layout.cells[bid] : cells)
				if (flow[r] > flow[source]) source = r
		let meanInflow = 0
		for (let m = 0; m < MONTHS; m++) {
			inflow[m] = flowMonthly[m * N + source]
			meanInflow += inflow[m] / MONTHS
		}
		if (bid >= 0 && !terminal)
			for (let m = 0; m < MONTHS; m++)
				inflow[m] = Math.max(
					0,
					(inflow[m] - regulation * meanInflow) / (1 - regulation),
				)

		let areaM2 = 0
		for (const r of cells) areaM2 += areaKm2[r] * 1e6
		for (let m = 0; m < MONTHS; m++) {
			let surfaceM3 = 0
			for (const r of cells) {
				const rainMm = rainfallMonthly[m * N + r]
				const evaporationMm =
					GROUNDWATER_CONFIG.lakeEvapShare * petMonthly[m * N + r]
				surfaceM3 += ((rainMm - evaporationMm) / 1000) * areaKm2[r] * 1e6
			}
			netM3[m] = inflow[m] * secondsPerMonth + surfaceM3
		}

		const { swingM, high, low } = lakeYear({
			netM3,
			areaM2,
			secondsPerMonth,
			outlet: !terminal,
		})
		const depthM = terminal
			? NO_OUTLET_DEPTH_M
			: DEPTH_AT_REF_M * (areaM2 / DEPTH_REF_M2) ** DEPTH_EXPONENT
		const season: LakeSeason =
			swingM >= depthM
				? "drying"
				: swingM >= MIN_SWING_M && swingM >= SEASONAL_DEPTH_SHARE * depthM
					? "seasonal"
					: "permanent"
		for (const r of cells) {
			out.lakeSeason[r] = code(season)
			out.lakeHigh[r] = high
			out.lakeLow[r] = low
			out.lakeSwingM[r] = swingM
		}
	}
}

export const LAKE_SEASON = {
	seasons: SEASONS,
	of,
	empty,
	classify,
}
