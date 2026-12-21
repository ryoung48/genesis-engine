import type {
	BfsParams,
	BfsResult,
	CsrGraph,
	PathParams,
	WithoutParams,
} from "@/model/shared/graph/types"

function bfs({ graph, sources, maxHops }: BfsParams): BfsResult {
	const count = graph.adjOffset.length - 1
	const dist = new Int32Array(count).fill(-1)
	const parent = new Int32Array(count).fill(-1)
	const queue = new Int32Array(count)
	let tail = 0
	for (const source of sources) {
		if (dist[source] !== -1) continue
		dist[source] = 0
		queue[tail++] = source
	}
	for (let head = 0; head < tail; head++) {
		const node = queue[head]!
		const hops = dist[node]!
		if (hops >= maxHops) continue
		for (let i = graph.adjOffset[node]!; i < graph.adjOffset[node + 1]!; i++) {
			const next = graph.adjList[i]!
			if (dist[next] !== -1) continue
			dist[next] = hops + 1
			parent[next] = node
			queue[tail++] = next
		}
	}
	return { dist, parent }
}

function pathTo({ parent, target }: PathParams): number[] {
	const path: number[] = []
	for (let node = target; node !== -1; node = parent[node]!) path.push(node)
	return path.reverse()
}

function without({ graph, closed }: WithoutParams): CsrGraph {
	if (closed.size === 0) return graph
	const count = graph.adjOffset.length - 1
	const adjOffset = new Int32Array(count + 1)
	const kept: number[] = []
	for (let node = 0; node < count; node++) {
		for (let i = graph.adjOffset[node]!; i < graph.adjOffset[node + 1]!; i++) {
			const neighbor = graph.adjList[i]!
			if (!closed.has(neighbor)) kept.push(neighbor)
		}
		adjOffset[node + 1] = kept.length
	}
	return { adjOffset, adjList: Int32Array.from(kept) }
}

export const GRAPH = { bfs, pathTo, without }
