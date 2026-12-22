import type {
	ComputeCulturesParams,
	CultureColorsParams,
	CultureTraitsParams,
} from "@/model/history/sim/culture/types"
import { GENDER_SYSTEM } from "@/model/history/sim/gender-system"
import { GRAPH_PARTITION } from "@/model/history/sim/graph-partition"
import { computePartitionBorderBlend } from "@/model/history/sim/partition-blend"
import type { GenesisPartition } from "@/model/society/types"

function computeCultures({
	provinces,
	seed,
	settledMask,
	inhabited,
}: ComputeCulturesParams): GenesisPartition {
	const active = new Uint8Array(provinces.count)
	let activeCount = 0
	for (let i = 0; i < provinces.count; i++) {
		if (provinces.desolate[i]) continue
		if (settledMask && !settledMask[i]) continue
		active[i] = 1
		activeCount++
	}
	const partition = GRAPH_PARTITION.computeGraphPartition({
		nodeCount: provinces.count,
		adjOffset: provinces.adjOffset,
		adjList: provinces.adjList,
		active,
		targetCount: Math.max(1, Math.floor(activeCount / 17)),
		seed: seed + 4101,
	})
	return withCultureTraits({ partition, provinces, inhabited, seed })
}

function withCultureTraits({
	partition,
	provinces,
	inhabited,
	seed,
}: CultureTraitsParams): GenesisPartition {
	// Border-bleed stripes: a static approximation of the old per-tick
	// culture-spread simulation (removed with the old history sim), computed
	// once here at generation time directly over province adjacency.
	const { blendSecondary, blendWeight } = computePartitionBorderBlend({
		nodeCount: provinces.count,
		adjOffset: provinces.adjOffset,
		adjList: provinces.adjList,
		assignment: Int32Array.from(partition.assignment, (partitionId, p) =>
			inhabited[p] ? partitionId : -1,
		),
		partitionSize: partition.size,
		seed: seed + 4103,
	})
	return {
		...partition,
		genderSystems: GENDER_SYSTEM.assignCultureGenderSystems({
			count: partition.count,
			seed: seed + 4102,
		}),
		blendSecondary,
		blendWeight,
	}
}

function colors({
	cultures,
	heritages,
	seed,
}: CultureColorsParams): Float32Array {
	return GRAPH_PARTITION.deriveChildColors({
		childCount: cultures.count,
		childToParent: heritages.assignment,
		parentColors: heritages.colors,
		seed: seed + 5101,
	})
}

export const CULTURE = {
	colors,
	computeCultures,
	withCultureTraits,
}
