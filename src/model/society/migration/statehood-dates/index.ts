import { HASH } from "@/model/shared/random/hash"
import type {
	HopsParams,
	StatehoodDatesParams,
} from "@/model/society/migration/statehood-dates/types"

const FIRST_LEAD_YEARS = 500
const STATEHOOD_CHANNEL = 5
const SETTLE_LAG_YEARS = 45

function hops({ graph, first, anchor }: HopsParams): Int32Array {
	const hop = new Int32Array(graph.count).fill(-1)
	const queue: number[] = []
	for (let p = 0; p < graph.count; p++)
		if (first[p] >= 0 && first[p] < anchor) {
			hop[p] = 0
			queue.push(p)
		}
	const grow = (from: number) => {
		for (let head = from; head < queue.length; head++) {
			const p = queue[head]
			for (let j = graph.adjOffset[p]; j < graph.adjOffset[p + 1]; j++) {
				const q = graph.adjList[j]
				if (first[q] === anchor && hop[q] < 0) {
					hop[q] = hop[p] + 1
					queue.push(q)
				}
			}
		}
	}
	grow(0)
	for (let p = 0; p < graph.count; p++)
		if (first[p] === anchor && hop[p] < 0) {
			hop[p] = 1
			const from = queue.length
			queue.push(p)
			grow(from)
		}
	return hop
}

function build({
	masks,
	years,
	graph,
	seed,
}: StatehoodDatesParams): Float64Array {
	const first = new Int32Array(graph.count).fill(-1)
	for (let k = masks.length - 1; k >= 0; k--)
		for (let p = 0; p < graph.count; p++) if (masks[k][p]) first[p] = k
	const statehoodYear = new Float64Array(graph.count).fill(Infinity)
	for (let k = 0; k < masks.length; k++) {
		const hop = hops({ graph, first, anchor: k })
		let maxHop = 1
		for (let p = 0; p < graph.count; p++)
			if (first[p] === k) maxHop = Math.max(maxHop, hop[p])
		const end = years[k] - SETTLE_LAG_YEARS
		const start = k === 0 ? end - FIRST_LEAD_YEARS : years[k - 1]
		for (let p = 0; p < graph.count; p++)
			if (first[p] === k)
				statehoodYear[p] =
					start +
					((end - start) *
						(hop[p] -
							1 +
							HASH.unit({ seed, channel: STATEHOOD_CHANNEL, salt: p }))) /
						maxHop
	}
	return statehoodYear
}

export const STATEHOOD_DATES = {
	build,
	firstLeadYears: FIRST_LEAD_YEARS,
	settleLagYears: SETTLE_LAG_YEARS,
}
