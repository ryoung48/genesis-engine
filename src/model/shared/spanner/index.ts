import { PriorityHeap } from "@/model/shared/min-heap"
import type {
	GreedySpannerParams,
	WithinBoundParams,
} from "@/model/shared/spanner/types"

function greedy({
	count,
	edges,
	seed,
	stretch,
	length,
}: GreedySpannerParams): Array<[number, number]> {
	const ordered = edges
		.map(([a, b]) => ({ a, b, length: length({ a, b }) }))
		.sort((x, y) => x.length - y.length || x.a - y.a || x.b - y.b)
	const neighbors = Array.from<unknown, Array<[number, number]>>(
		{ length: count },
		() => [],
	)
	const distance = new Float64Array(count)
	const stamp = new Int32Array(count)
	const kept: Array<[number, number]> = []
	let round = 0
	for (const [a, b] of seed) {
		const cost = length({ a, b })
		neighbors[a].push([b, cost])
		neighbors[b].push([a, cost])
	}

	function withinBound({ from, to, bound }: WithinBoundParams) {
		round++
		const heap = new PriorityHeap<number>()
		distance[from] = 0
		stamp[from] = round
		heap.push(0, from)
		while (heap.size) {
			const { key, value: node } = heap.pop() as {
				key: number
				value: number
			}
			if (key > distance[node]) continue
			if (node === to) return true
			for (const [next, cost] of neighbors[node]) {
				const total = key + cost
				if (total > bound) continue
				if (stamp[next] !== round || total < distance[next]) {
					stamp[next] = round
					distance[next] = total
					heap.push(total, next)
				}
			}
		}
		return false
	}

	for (const { a, b, length: cost } of ordered) {
		if (withinBound({ from: a, to: b, bound: stretch * cost })) continue
		neighbors[a].push([b, cost])
		neighbors[b].push([a, cost])
		kept.push([a, b])
	}
	return kept
}

export const SPANNER = { greedy }
