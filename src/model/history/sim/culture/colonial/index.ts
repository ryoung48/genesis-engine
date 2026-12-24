import { CULTURE } from "@/model/history/sim/culture"
import type {
	AssignSettlersParams,
	ColonialCultures,
	ColonyGroup,
	ColonyGroupsParams,
	CultureSeedsParams,
	EdgeDistanceParams,
	InheritGenderParams,
	JoinLanguagesParams,
	RebuildPartitionsParams,
	SettleColonialCulturesParams,
	SettledAssignment,
} from "@/model/history/sim/culture/colonial/types"
import { LANGUAGE_AREA } from "@/model/history/sim/language-area"
import { PLACEMENT_FRONTIER } from "@/model/history/sim/nations/placement/frontier"
import { NESTED_PARTITION } from "@/model/history/sim/nested-partition"
import { PriorityHeap } from "@/model/shared/min-heap"
import type { GenesisPartition } from "@/model/society/types"

const FORK_CHANNEL = 4110
const MAX_NATIVE_COLLAPSE = 0.9
const FULL_COLLAPSE_ISOLATION_YEARS = 500
// By climate zone difference, for the zones from arctic to tropical.
const ZONE_FITNESS = [1, 1, 0.2, 0, 0, 0]
const WARMEST_HABITABLE_ZONE = 6
const SETTLEMENT_MATURITY_YEARS = 150
const FRONTIER_KM_PER_YEAR = 5
const SETTLER_DENSITY = 0.25
const MIN_FORK_SETTLER_PROVINCES = 8
const TAKEOVER_SHARE = 0.5
const OCEAN_COASTAL = 2

function colonizerOf(params: SettleColonialCulturesParams): Int32Array {
	const { assignment, nationColonizer } = params.nations
	return Int32Array.from(assignment, (nation) =>
		nation >= 0 ? nationColonizer[nation] : -1,
	)
}

function edgeKm({ aProvince, bProvince, params }: EdgeDistanceParams): number {
	return (
		PLACEMENT_FRONTIER.provinceSeedDistance({
			aProvince,
			bProvince,
			provinceSeeds: params.provinces.seeds,
			r_xyz: params.r_xyz,
		}) * params.planetRadiusKm
	)
}

function coastDistanceKm(params: SettleColonialCulturesParams): Float64Array {
	const { count, adjOffset, adjList } = params.provinces
	const colonizer = colonizerOf(params)
	const distance = new Float64Array(count).fill(Number.POSITIVE_INFINITY)
	const heap = new PriorityHeap<number>()
	for (let province = 0; province < count; province++) {
		if (colonizer[province] < 0) continue
		if (params.waterAccess[province] < OCEAN_COASTAL) continue
		distance[province] = 0
		heap.push(0, province)
	}
	for (let next = heap.pop(); next; next = heap.pop()) {
		const { key, value: province } = next
		if (key > distance[province]) continue
		for (let j = adjOffset[province]; j < adjOffset[province + 1]; j++) {
			const neighbor = adjList[j]
			if (colonizer[neighbor] !== colonizer[province]) continue
			const km =
				key + edgeKm({ aProvince: province, bProvince: neighbor, params })
			if (km >= distance[neighbor]) continue
			distance[neighbor] = km
			heap.push(km, neighbor)
		}
	}
	return distance
}

function medianInhabited(population: Float32Array): number {
	const inhabited = population.filter((people) => people > 0).sort()
	return inhabited.length > 0 ? inhabited[inhabited.length >> 1] : 1
}

function settlerShares(params: SettleColonialCulturesParams): Float32Array {
	const { contactYear, arrivalYear, startYear, population, provinces } = params
	const { seeds, assignment, nationColonizer } = params.nations
	const distanceKm = coastDistanceKm(params)
	const median = medianInhabited(population)
	const zone = (province: number) =>
		params.climateZones[provinces.seeds[province]]
	const share = new Float32Array(provinces.count)
	for (let province = 0; province < provinces.count; province++) {
		const nation = assignment[province]
		const colonizer = nation >= 0 ? nationColonizer[nation] : -1
		if (colonizer < 0) continue
		const isolation = Math.max(0, contactYear[province] - arrivalYear[province])
		const survival =
			1 -
			MAX_NATIVE_COLLAPSE *
				Math.min(1, isolation / FULL_COLLAPSE_ISOLATION_YEARS)
		const here = zone(province)
		const home = zone(seeds[colonizer])
		const fitness =
			Math.max(here, home) > WARMEST_HABITABLE_ZONE
				? 0
				: ZONE_FITNESS[Math.abs(here - home)]
		const years = Math.max(0, startYear - contactYear[seeds[nation]])
		const age = Math.min(1, years / SETTLEMENT_MATURITY_YEARS)
		const reach = Math.max(
			0,
			1 - distanceKm[province] / (FRONTIER_KM_PER_YEAR * Math.max(1, years)),
		)
		const settlers = SETTLER_DENSITY * fitness * age * reach
		const natives = (survival * population[province]) / median
		share[province] = settlers > 0 ? settlers / (settlers + natives) : 0
	}
	return share
}

function colonyGroups({
	params,
	settlerShare,
}: ColonyGroupsParams): ColonyGroup[] {
	const { seeds, assignment, nationColonizer } = params.nations
	const groups = new Map<number, ColonyGroup>()
	for (let nation = 0; nation < seeds.length; nation++) {
		const colonizer = nationColonizer[nation]
		if (colonizer < 0 || params.colonyRoot[nation] >= 0) continue
		groups.set(nation, {
			root: nation,
			colonizer,
			provinces: [],
			settlers: 0,
			culture: params.cultures.assignment[seeds[colonizer]],
			forked: false,
		})
	}
	for (let province = 0; province < assignment.length; province++) {
		const nation = assignment[province]
		if (nation < 0) continue
		const root = params.colonyRoot[nation]
		const group = groups.get(root >= 0 ? root : nation)
		if (!group) continue
		group.provinces.push(province)
		group.settlers += settlerShare[province]
	}
	return [...groups.values()]
}

function assignSettlers({
	params,
	settlerShare,
	groups,
}: AssignSettlersParams): SettledAssignment {
	const { cultures, nations } = params
	const { blendSecondary, blendWeight } = cultures
	if (!blendSecondary || !blendWeight)
		throw new Error("Cultures have no border blend")
	const settled: SettledAssignment = {
		assignment: cultures.assignment.slice(),
		blendSecondary: blendSecondary.slice(),
		blendWeight: blendWeight.slice(),
		settlerHome: new Int32Array(cultures.assignment.length).fill(-1),
		minorityCulture: new Int32Array(cultures.assignment.length).fill(-1),
	}
	for (const { provinces, culture, colonizer } of groups)
		for (const province of provinces) {
			const native = cultures.assignment[province]
			const share = settlerShare[province]
			if (share <= 0 || native < 0 || native === culture) continue
			if (share <= TAKEOVER_SHARE) {
				settled.minorityCulture[province] = culture
				continue
			}
			settled.assignment[province] = culture
			settled.minorityCulture[province] = native
			settled.blendSecondary[province] = -1
			settled.blendWeight[province] = 0
			settled.settlerHome[province] = nations.seeds[colonizer]
		}
	return settled
}

// A native culture whose seed province was settled moves its seed to the most
// populous province it still holds. One with none left keeps the old seed.
function cultureSeeds({
	params,
	assignment,
	forks,
}: CultureSeedsParams): Int32Array {
	const { cultures, nations, population } = params
	const seeds = cultures.seeds.slice()
	const moved = new Set<number>()
	for (let culture = 0; culture < seeds.length; culture++) {
		const seed = seeds[culture]
		if (cultures.assignment[seed] === culture && assignment[seed] !== culture)
			moved.add(culture)
	}
	for (let province = 0; province < assignment.length; province++) {
		const culture = assignment[province]
		if (!moved.has(culture)) continue
		if (
			assignment[seeds[culture]] !== culture ||
			population[province] > population[seeds[culture]]
		)
			seeds[culture] = province
	}
	return Int32Array.from([
		...seeds,
		...forks.map(({ root }) => nations.seeds[root]),
	])
}

function rebuildPartitions({
	params,
	settled,
	forks,
	forkParents,
}: RebuildPartitionsParams): Pick<ColonialCultures, "cultures" | "heritages"> {
	const { cultures, heritages, provinces, nations, seed } = params
	const { languageSeeds, nameSeeds, genderSystems } = cultures
	const heritageLanguages = heritages.languageSeeds
	const heritageNames = heritages.nameSeeds
	if (
		!languageSeeds ||
		!nameSeeds ||
		!genderSystems ||
		!heritageLanguages ||
		!heritageNames
	)
		throw new Error("Cultures have no identity to fork")
	const inherit = (values: ArrayLike<number>) => [
		...Array.from(values),
		...Array.from(forkParents, (parent) => values[parent]),
	]
	const forkIdentity = NESTED_PARTITION.identitySeeds({
		sources: Int32Array.from(forks, ({ root }) => nations.seeds[root]),
		seed: seed + FORK_CHANNEL,
	})
	const forked: GenesisPartition = {
		...NESTED_PARTITION.layerPartition({
			childToGroup: settled.assignment,
			seeds: cultureSeeds({ params, assignment: settled.assignment, forks }),
			childAdjOffset: provinces.adjOffset,
			childAdjList: provinces.adjList,
			identity: {
				languageSeeds: Int32Array.from(inherit(languageSeeds)),
				nameSeeds: Int32Array.from([...nameSeeds, ...forkIdentity.nameSeeds]),
			},
			colors: cultures.colors,
		}),
		genderSystems: Uint8Array.from(inherit(genderSystems)),
		blendSecondary: settled.blendSecondary,
		blendWeight: settled.blendWeight,
	}
	const grouped = NESTED_PARTITION.layerPartition({
		childToGroup: Int32Array.from(inherit(heritages.assignment)),
		seeds: heritages.seeds,
		childAdjOffset: forked.adjOffset,
		childAdjList: forked.adjList,
		identity: { languageSeeds: heritageLanguages, nameSeeds: heritageNames },
		colors: heritages.colors,
	})
	forked.colors = CULTURE.colors({ cultures: forked, heritages: grouped, seed })
	return { cultures: forked, heritages: grouped }
}

function settle(params: SettleColonialCulturesParams): ColonialCultures | null {
	if (!params.nations.nationColonizer.some((colonizer) => colonizer >= 0))
		return null
	const settlerShare = settlerShares(params)
	const groups = colonyGroups({ params, settlerShare })
	const forks = groups.filter(
		({ settlers }) => settlers >= MIN_FORK_SETTLER_PROVINCES,
	)
	const forkParents = Int32Array.from(forks, ({ culture }) => culture)
	forks.forEach((group, k) => {
		group.culture = params.cultures.count + k
		group.forked = true
	})
	const settled = assignSettlers({ params, settlerShare, groups })
	const { settlerHome, minorityCulture } = settled
	return {
		...rebuildPartitions({ params, settled, forks, forkParents }),
		forkParents,
		diagnostics: { settlerShare, settlerHome, minorityCulture, groups },
	}
}

// Language areas are grown over the native cultures. Each fork then joins its
// parent's area, so settlers keep their speech overseas.
function joinLanguages({
	languages,
	cultures,
	forkParents,
}: JoinLanguagesParams): GenesisPartition {
	const { languageSeeds, nameSeeds } = languages
	if (!languageSeeds || !nameSeeds)
		throw new Error("Language areas have no identity seeds")
	return LANGUAGE_AREA.layer({
		params: { cultures },
		assignment: Int32Array.from([
			...languages.assignment,
			...Array.from(forkParents, (parent) => languages.assignment[parent]),
		]),
		seeds: languages.seeds,
		identity: { languageSeeds, nameSeeds },
	})
}

function inheritGender({ cultures, forkParents }: InheritGenderParams): void {
	const { genderSystems, count } = cultures
	if (!genderSystems) return
	const natives = count - forkParents.length
	forkParents.forEach((parent, k) => {
		genderSystems[natives + k] = genderSystems[parent]
	})
}

export const COLONIAL_CULTURE = { settle, joinLanguages, inheritGender }
