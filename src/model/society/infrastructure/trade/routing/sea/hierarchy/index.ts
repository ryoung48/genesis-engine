import { PriorityHeap } from "@/model/shared/min-heap"
import { SPANNER } from "@/model/shared/spanner"
import type {
	BackboneCandidate,
	HierarchyPairsParams,
} from "@/model/society/infrastructure/trade/routing/sea/hierarchy/types"

function pairs({
	count,
	edges,
	lengths,
	roots,
	stretch,
}: HierarchyPairsParams): Array<[number, number]> {
	const neighbors = Array.from<unknown, Array<[number, number]>>(
		{ length: count },
		() => [],
	)
	for (let i = 0; i < edges.length; i++) {
		const [a, b] = edges[i]
		neighbors[a].push([b, lengths[i]])
		neighbors[b].push([a, lengths[i]])
	}
	const distance = new Float64Array(count).fill(Infinity)
	const parent = new Int32Array(count).fill(-1)
	const owner = new Int32Array(count).fill(-1)
	const heap = new PriorityHeap<number>()
	for (let node = 0; node < count; node++) {
		if (!roots[node]) continue
		distance[node] = 0
		owner[node] = node
		heap.push(0, node)
	}
	const settled: number[] = []
	while (heap.size) {
		const { key, value: node } = heap.pop() as { key: number; value: number }
		if (key > distance[node]) continue
		settled.push(node)
		for (const [next, cost] of neighbors[node]) {
			const total = key + cost
			if (total >= distance[next]) continue
			distance[next] = total
			parent[next] = node
			owner[next] = owner[node]
			heap.push(total, next)
		}
	}
	const rivals = new Map<number, BackboneCandidate>()
	for (let i = 0; i < edges.length; i++) {
		const [u, v] = edges[i]
		if (owner[u] < 0 || owner[v] < 0 || owner[u] === owner[v]) continue
		const a = Math.min(owner[u], owner[v])
		const b = Math.max(owner[u], owner[v])
		const weight = distance[u] + lengths[i] + distance[v]
		const key = a * count + b
		const known = rivals.get(key)
		if (!known || weight < known.weight) rivals.set(key, { a, b, weight })
	}
	const backbone = SPANNER.greedy({
		seed: [],
		count,
		edges: [...rivals.values()].map(({ a, b }) => [a, b]),
		stretch,
		length: ({ a, b }) =>
			(rivals.get(Math.min(a, b) * count + Math.max(a, b)) as BackboneCandidate)
				.weight,
	})
	const feeders = settled
		.filter((node) => parent[node] >= 0)
		.map((node): [number, number] => [parent[node], node])
	const seen = new Set<number>()
	const result: Array<[number, number]> = []
	for (const [x, y] of [...backbone, ...feeders]) {
		const a = Math.min(x, y)
		const b = Math.max(x, y)
		const key = a * count + b
		if (seen.has(key)) continue
		seen.add(key)
		result.push([a, b])
	}
	return result
}

export const SEA_HIERARCHY = { pairs }
