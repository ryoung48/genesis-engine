import { CULTURE } from "@/model/history/sim/culture"
import { GRAPH_PARTITION } from "@/model/history/sim/graph-partition"
import { NESTED_PARTITION } from "@/model/history/sim/nested-partition"
import type {
	DerivePeoplesParams,
	Peoples,
} from "@/model/history/sim/peoples/types"
import { TRAVEL_COST } from "@/model/history/sim/travel-cost"
import { RNG } from "@/model/shared/random/rng"

const CULTURE_CHANNEL = 4101
const HERITAGE_CHANNEL = 4106
const PROVINCES_PER_HERITAGE = 64
const PROVINCES_PER_CULTURE = 17

function derive({
	travel,
	active,
	inhabited,
	population,
	seed,
}: DerivePeoplesParams): Peoples {
	const { provinces } = travel
	const edges = TRAVEL_COST.cultureEdges(travel)
	const ancestry =
		population.predecessor && population.contactYear
			? {
					predecessor: population.predecessor,
					contactYear: population.contactYear,
					startYear: population.startYear,
				}
			: null
	const heritageGroups = NESTED_PARTITION.grow({
		edges,
		parent: Int32Array.from(active, (on) => (on ? 0 : -1)),
		parentCount: 1,
		perGroup: PROVINCES_PER_HERITAGE,
		population: population.population,
		nodeWeight: null,
		spacing: "hex",
		ancestry,
		fixed: null,
		seed: seed + HERITAGE_CHANNEL,
	})
	const cultureGroups = NESTED_PARTITION.grow({
		edges,
		parent: heritageGroups.assignment,
		parentCount: heritageGroups.count,
		perGroup: PROVINCES_PER_CULTURE,
		population: population.population,
		nodeWeight: null,
		spacing: "hex",
		ancestry,
		fixed: null,
		seed: seed + CULTURE_CHANNEL,
	})
	const cultures = CULTURE.withCultureTraits({
		partition: NESTED_PARTITION.layerPartition({
			childToGroup: cultureGroups.assignment,
			seeds: cultureGroups.seeds,
			childAdjOffset: provinces.adjOffset,
			childAdjList: provinces.adjList,
			identity: NESTED_PARTITION.identitySeeds({
				sources: cultureGroups.seeds,
				seed: seed + CULTURE_CHANNEL,
			}),
			colors: new Float32Array(cultureGroups.count * 3),
		}),
		provinces,
		inhabited,
		seed,
	})
	const heritageOfCulture = Int32Array.from(
		cultureGroups.seeds,
		(province) => heritageGroups.assignment[province],
	)
	const heritages = NESTED_PARTITION.layerPartition({
		childToGroup: heritageOfCulture,
		seeds: Int32Array.from(
			heritageGroups.seeds,
			(province) => cultureGroups.assignment[province],
		),
		childAdjOffset: cultures.adjOffset,
		childAdjList: cultures.adjList,
		identity: NESTED_PARTITION.identitySeeds({
			sources: heritageGroups.seeds,
			seed: seed + HERITAGE_CHANNEL,
		}),
		colors: GRAPH_PARTITION.generatePartitionColors({
			count: heritageGroups.count,
			rng: RNG.createRng({ seed: seed + HERITAGE_CHANNEL }),
		}),
	})
	return { cultures, heritages }
}

export const PEOPLES = { derive }
