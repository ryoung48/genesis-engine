import type {
	AddLinkParams,
	ComputeLanguageAreasParams,
	CultureContact,
	CultureLinksParams,
	LayerAreasParams,
} from "@/model/history/sim/language-area/types"
import { NESTED_PARTITION } from "@/model/history/sim/nested-partition"
import { TRAVEL_COST } from "@/model/history/sim/travel-cost"
import type { TravelEdges } from "@/model/history/sim/travel-cost/types"
import type { GenesisPartition } from "@/model/society/types"

const AREA_CHANNEL = 4107
const PROVINCES_PER_AREA = 41
const ROOTING_YEARS = 100

function contacts(params: ComputeLanguageAreasParams): CultureContact[] {
	const { cultures, contactYear, startYear } = params
	const culture = cultures.assignment
	const rooted = (province: number) =>
		contactYear[province] <= startYear - ROOTING_YEARS
	const found = new Map<number, CultureContact>()
	const add = ({ a, b, cost }: AddLinkParams) => {
		const ca = culture[a]
		const cb = culture[b]
		if (ca < 0 || cb < 0 || ca === cb) return
		if (!rooted(a) || !rooted(b)) return
		const low = Math.min(ca, cb)
		const high = Math.max(ca, cb)
		const key = low * cultures.count + high
		const known = found.get(key)
		if (!known) {
			found.set(key, { a: low, b: high, count: 1, cost })
			return
		}
		known.count++
		if (cost < known.cost) known.cost = cost
	}
	const land = TRAVEL_COST.cultureEdges(params.travel)
	for (let a = 0; a < land.adjOffset.length - 1; a++)
		for (let j = land.adjOffset[a]; j < land.adjOffset[a + 1]; j++) {
			const b = land.adjList[j]
			if (b <= a) continue
			for (let k = land.adjOffset[b]; k < land.adjOffset[b + 1]; k++)
				if (land.adjList[k] === a)
					add({ a, b, cost: (land.cost[j] + land.cost[k]) / 2 })
		}
	for (const link of TRAVEL_COST.seaLinks({
		...params.travel,
		routes: params.routes,
		inhabited: params.inhabited,
	}))
		add(link)
	return [...found.entries()]
		.sort((x, y) => x[0] - y[0])
		.map(([, contact]) => contact)
}

function cultureLinks({
	contacts: all,
	params,
}: CultureLinksParams): TravelEdges {
	const { cultures, heritages } = params
	const best = all.filter(
		({ a, b }) => heritages.assignment[a] === heritages.assignment[b],
	)
	const degree = new Int32Array(cultures.count)
	for (const { a, b } of best) {
		degree[a]++
		degree[b]++
	}
	const adjOffset = new Int32Array(cultures.count + 1)
	for (let c = 0; c < cultures.count; c++)
		adjOffset[c + 1] = adjOffset[c] + degree[c]
	const adjList = new Int32Array(adjOffset[cultures.count])
	const cost = new Float64Array(adjOffset[cultures.count])
	const cursor = adjOffset.slice(0, cultures.count)
	for (const link of best) {
		adjList[cursor[link.a]] = link.b
		cost[cursor[link.a]++] = link.cost
		adjList[cursor[link.b]] = link.a
		cost[cursor[link.b]++] = link.cost
	}
	return { adjOffset, adjList, cost }
}

function culturePopulation({
	cultures,
	population,
}: Pick<ComputeLanguageAreasParams, "cultures" | "population">): Float32Array {
	const total = new Float32Array(cultures.count)
	for (let province = 0; province < cultures.assignment.length; province++) {
		const culture = cultures.assignment[province]
		if (culture >= 0) total[culture] += population[province]
	}
	return total
}

function layer({
	params,
	assignment,
	seeds,
	identity,
}: LayerAreasParams): GenesisPartition {
	const { cultures } = params
	return NESTED_PARTITION.layerPartition({
		childToGroup: assignment,
		seeds,
		childAdjOffset: cultures.adjOffset,
		childAdjList: cultures.adjList,
		identity,
		colors: new Float32Array(seeds.length * 3),
	})
}

function compute(params: ComputeLanguageAreasParams): GenesisPartition {
	const { cultures, heritages, seed } = params
	const grown = NESTED_PARTITION.grow({
		edges: cultureLinks({ contacts: contacts(params), params }),
		parent: Int32Array.from(heritages.assignment, (heritage, culture) =>
			cultures.size[culture] > 0 ? heritage : -1,
		),
		parentCount: heritages.count,
		perGroup: PROVINCES_PER_AREA,
		nodeWeight: Float64Array.from(cultures.size),
		spacing: "none",
		population: culturePopulation(params),
		ancestry: null,
		fixed: null,
		seed: seed + AREA_CHANNEL,
	})
	return layer({
		params,
		assignment: grown.assignment,
		seeds: grown.seeds,
		identity: NESTED_PARTITION.identitySeeds({
			sources: Int32Array.from(
				grown.seeds,
				(culture) => cultures.seeds[culture],
			),
			seed: seed + AREA_CHANNEL,
		}),
	})
}

export const LANGUAGE_AREA = {
	compute,
	contacts,
	culturePopulation,
	layer,
}
