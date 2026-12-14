import { GRAPH_PARTITION } from "@/model/history/sim/graph-partition"
import type {
	AncestorGroupParams,
	FallbackParams,
	GrowParams,
	IdentitySeeds,
	IdentitySeedsParams,
	LayerPartitionParams,
	NestedGroups,
} from "@/model/history/sim/nested-partition/types"
import { HASH } from "@/model/shared/random/hash"
import type { GenesisPartition } from "@/model/society/types"

const PARENT_STRIDE = 8191
const ROOTING_YEARS = 100
const NAME_SEED_OFFSET = 3109
const MAX_IDENTITY_SEED = 0x7ffffffe

function ancestorGroup({ params, heap, anchor }: AncestorGroupParams): number {
	const { ancestry, parent } = params
	if (!ancestry) return -1
	if (!(ancestry.contactYear[anchor] <= ancestry.startYear - ROOTING_YEARS))
		return -1
	let node = ancestry.predecessor[anchor]
	for (let steps = 0; node >= 0 && steps < heap.length; steps++) {
		if (heap[node] >= 0)
			return parent[node] === parent[anchor] ? heap[node] : -1
		node = ancestry.predecessor[node]
	}
	return -1
}

function fallback({ params, heap, assignment, seeds }: FallbackParams): void {
	const { edges, parent, population } = params
	const component: number[] = []
	const stack: number[] = []
	for (let start = 0; start < heap.length; start++) {
		if (parent[start] < 0 || assignment[start] >= 0) continue
		component.length = 0
		assignment[start] = -2
		stack.push(start)
		while (stack.length > 0) {
			const node = stack.pop() as number
			component.push(node)
			for (let j = edges.adjOffset[node]; j < edges.adjOffset[node + 1]; j++) {
				const nb = edges.adjList[j]
				if (parent[nb] !== parent[start] || assignment[nb] !== -1) continue
				assignment[nb] = -2
				stack.push(nb)
			}
		}
		let anchor = component[0]
		for (const node of component)
			if (
				population[node] > population[anchor] ||
				(population[node] === population[anchor] && node < anchor)
			)
				anchor = node
		let group = ancestorGroup({ params, heap, anchor })
		if (group < 0) {
			group = seeds.length
			seeds.push(anchor)
		}
		for (const node of component) assignment[node] = group
	}
}

function grow(params: GrowParams): NestedGroups {
	const {
		edges,
		parent,
		parentCount,
		perGroup,
		nodeWeight,
		spacing,
		fixed,
		seed,
	} = params
	const nodeCount = parent.length
	const heap = fixed
		? fixed.assignment.slice()
		: new Int32Array(nodeCount).fill(-1)
	const seeds: number[] = fixed ? Array.from(fixed.seeds) : []
	const members: number[][] = Array.from(
		{ length: parentCount },
		(): number[] => [],
	)
	for (let node = 0; node < nodeCount; node++)
		if (parent[node] >= 0 && heap[node] < 0) members[parent[node]].push(node)
	const active = new Uint8Array(nodeCount)
	for (let group = 0; group < parentCount; group++) {
		const nodes = members[group]
		if (nodes.length === 0) continue
		let weight = 0
		for (const node of nodes) {
			active[node] = 1
			weight += nodeWeight ? nodeWeight[node] : 1
		}
		const grown = GRAPH_PARTITION.computeWeightedPartition({
			nodeCount,
			adjOffset: edges.adjOffset,
			adjList: edges.adjList,
			edgeCost: edges.cost,
			active,
			transit: null,
			seeding: {
				kind: "target",
				targetCount: Math.max(1, Math.round(weight / perGroup)),
				spacing,
				nodeWeight,
			},
			strength: "random",
			maxCost: Number.POSITIVE_INFINITY,
			seed: seed + group * PARENT_STRIDE,
		})
		const offset = seeds.length
		seeds.push(...grown.seeds)
		for (const node of nodes) {
			active[node] = 0
			if (grown.assignment[node] >= 0)
				heap[node] = offset + grown.assignment[node]
		}
	}
	const assignment = heap.slice()
	fallback({ params, heap, assignment, seeds })
	return {
		assignment,
		seeds: Int32Array.from(seeds),
		count: seeds.length,
	}
}

function identitySeeds({ sources, seed }: IdentitySeedsParams): IdentitySeeds {
	const draw = (channel: number, source: number) =>
		1 +
		Math.floor(HASH.unit({ seed, channel, salt: source }) * MAX_IDENTITY_SEED)
	return {
		languageSeeds: Int32Array.from(sources, (source) => draw(0, source)),
		nameSeeds: Int32Array.from(sources, (source) =>
			draw(NAME_SEED_OFFSET, source),
		),
	}
}

function layerPartition({
	childToGroup,
	seeds,
	childAdjOffset,
	childAdjList,
	identity,
	colors,
}: LayerPartitionParams): GenesisPartition {
	const count = seeds.length
	const size = new Int32Array(count)
	for (const group of childToGroup) if (group >= 0) size[group]++
	const { adjOffset, adjList } = GRAPH_PARTITION.partitionAdjacency({
		count,
		assignment: childToGroup,
		adjOffset: childAdjOffset,
		adjList: childAdjList,
	})
	return {
		assignment: childToGroup,
		seeds,
		...identity,
		count,
		adjOffset,
		adjList,
		size,
		colors,
	}
}

export const NESTED_PARTITION = { grow, identitySeeds, layerPartition }
