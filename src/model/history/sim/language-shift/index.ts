import { LANGUAGE_AREA } from "@/model/history/sim/language-area"
import type {
	ApplyLanguageShiftParams,
	CandidatesParams,
	LanguageShiftEntry,
	LanguageShiftResult,
	RewriteAreasParams,
	SelectShiftsParams,
} from "@/model/history/sim/language-shift/types"
import type { GenesisPartition } from "@/model/society/types"

const MIN_SHARE = 0.5
const MIN_RATIO = 1
const SHIFTED_CULTURE_SHARE = 0.114

function candidates({ params, areas }: CandidatesParams): LanguageShiftEntry[] {
	const { cultures, heritages } = params
	const areaOf = areas.assignment
	const culturePopulation = LANGUAGE_AREA.culturePopulation(params)
	const areaPopulation = new Float64Array(areas.count)
	for (let culture = 0; culture < cultures.count; culture++)
		if (areaOf[culture] >= 0)
			areaPopulation[areaOf[culture]] += culturePopulation[culture]
	const total = new Float64Array(cultures.count)
	const foreign = Array.from(
		{ length: cultures.count },
		() => new Map<number, number>(),
	)
	const addForeign = (culture: number, area: number, count: number) =>
		foreign[culture].set(area, (foreign[culture].get(area) ?? 0) + count)
	for (const { a, b, count } of LANGUAGE_AREA.contacts(params)) {
		total[a] += count
		total[b] += count
		if (areaOf[a] < 0 || areaOf[b] < 0) continue
		if (heritages.assignment[a] === heritages.assignment[b]) continue
		addForeign(a, areaOf[b], count)
		addForeign(b, areaOf[a], count)
	}
	const found: LanguageShiftEntry[] = []
	for (let culture = 0; culture < cultures.count; culture++) {
		const own = areaOf[culture]
		if (own < 0 || areaPopulation[own] <= 0) continue
		if (areas.seeds[own] === culture && areas.size[own] > 1) continue
		let best: LanguageShiftEntry | null = null
		for (const area of [...foreign[culture].keys()].sort((x, y) => x - y)) {
			const share = (foreign[culture].get(area) ?? 0) / total[culture]
			const ratio = areaPopulation[area] / areaPopulation[own]
			if (share < MIN_SHARE || ratio < MIN_RATIO) continue
			const pressure = share * Math.log(1 + ratio)
			if (!best || pressure > best.pressure)
				best = {
					culture,
					fromArea: own,
					toArea: area,
					share,
					ratio,
					pressure,
				}
		}
		if (best) found.push(best)
	}
	return found
}

function select({
	candidates: eligible,
	areas,
	limit,
}: SelectShiftsParams): LanguageShiftEntry[] {
	const ranked = eligible.toSorted(
		(x, y) => y.pressure - x.pressure || x.culture - y.culture,
	)
	const chosen: LanguageShiftEntry[] = []
	const targeted = new Set<number>()
	const emptied = new Set<number>()
	for (const entry of ranked) {
		if (chosen.length >= limit) break
		if (targeted.has(entry.fromArea) || emptied.has(entry.toArea)) continue
		chosen.push(entry)
		targeted.add(entry.toArea)
		if (areas.size[entry.fromArea] === 1) emptied.add(entry.fromArea)
	}
	return chosen
}

function rewrite({
	params,
	areas,
	shifts,
}: RewriteAreasParams): GenesisPartition {
	const { languageSeeds, nameSeeds } = areas
	if (!languageSeeds || !nameSeeds)
		throw new Error("Language areas have no identity seeds")
	const moved = new Int32Array(areas.assignment)
	for (const { culture, toArea } of shifts) moved[culture] = toArea
	const size = new Int32Array(areas.count)
	for (const area of moved) if (area >= 0) size[area]++
	const kept: number[] = []
	const remap = new Int32Array(areas.count).fill(-1)
	for (let area = 0; area < areas.count; area++)
		if (size[area] > 0) remap[area] = kept.push(area) - 1
	return LANGUAGE_AREA.layer({
		params,
		assignment: Int32Array.from(moved, (area) =>
			area >= 0 ? remap[area] : -1,
		),
		seeds: Int32Array.from(kept, (area) => areas.seeds[area]),
		identity: {
			languageSeeds: Int32Array.from(kept, (area) => languageSeeds[area]),
			nameSeeds: Int32Array.from(kept, (area) => nameSeeds[area]),
		},
	})
}

function apply({
	params,
	areas,
}: ApplyLanguageShiftParams): LanguageShiftResult {
	const eligible = candidates({ params, areas })
	const shifts = select({
		candidates: eligible,
		areas,
		limit: Math.floor(SHIFTED_CULTURE_SHARE * params.cultures.count),
	})
	return {
		languages: rewrite({ params, areas, shifts }),
		diagnostics: {
			cultureCount: params.cultures.count,
			areaCountBefore: areas.count,
			eligibleCount: eligible.length,
			eligiblePressures: eligible.map((entry) => entry.pressure),
			shifts,
		},
	}
}

export const LANGUAGE_SHIFT = { apply }
