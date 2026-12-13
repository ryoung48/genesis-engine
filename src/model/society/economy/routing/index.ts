import { PriorityHeap } from "@/model/shared/min-heap"
import { ECONOMY_TUNING } from "@/model/society/economy/economy-tuning"
import { GOODS } from "@/model/society/economy/goods"
import type {
	AllocateParams,
	Distances,
	DistancesParams,
	RoundParams,
	RouteLog,
	RouteRecords,
	RoutesParams,
	ToLinksParams,
} from "@/model/society/economy/routing/types"

const NEGLIGIBLE = 1e-9

function newLog(): RouteLog {
	return { origin: [], destination: [], good: [], amount: [] }
}

function distances({
	marketCount: M,
	linkOffset,
	linkList,
	linkDecimas,
}: DistancesParams): Distances {
	const E = linkList.length
	const decimas = new Float64Array(M * M).fill(Number.POSITIVE_INFINITY)
	const hops = new Uint8Array(M * M)
	const via = new Int32Array(M * M).fill(-1)
	const linkFrom = new Int32Array(E)
	for (let m = 0; m < M; m++)
		for (let e = linkOffset[m]; e < linkOffset[m + 1]; e++) linkFrom[e] = m
	const linkReverse = new Int32Array(E).fill(-1)
	for (let m = 0; m < M; m++)
		for (let e = linkOffset[m]; e < linkOffset[m + 1]; e++) {
			const n = linkList[e]
			for (let r = linkOffset[n]; r < linkOffset[n + 1]; r++)
				if (linkList[r] === m) linkReverse[e] = r
		}
	for (let s = 0; s < M; s++) {
		const base = s * M
		const settled = new Uint8Array(M)
		decimas[base + s] = 0
		const heap = new PriorityHeap<number>()
		heap.push(0, s)
		for (let top = heap.pop(); top; top = heap.pop()) {
			const m = top.value
			if (settled[m]) continue
			settled[m] = 1
			for (let e = linkOffset[m]; e < linkOffset[m + 1]; e++) {
				const n = linkList[e]
				const through = decimas[base + m] + linkDecimas[e]
				if (through >= decimas[base + n]) continue
				decimas[base + n] = through
				hops[base + n] = hops[base + m] + 1
				via[base + n] = e
				heap.push(through, n)
			}
		}
	}
	const reachDecimas = Float64Array.from(GOODS.all, (good) =>
		good.carriage > 0
			? (ECONOMY_TUNING.reachMultiple * good.value) / good.carriage
			: Number.POSITIVE_INFINITY,
	)
	return {
		marketCount: M,
		decimas,
		hops,
		via,
		linkFrom,
		linkReverse,
		reachDecimas,
	}
}

function round({
	supply,
	demand,
	decay,
	sinkCount,
}: RoundParams): Float64Array {
	const sourceCount = supply.length
	const weight = new Float64Array(sourceCount * sinkCount)
	let total = 0
	let connectedSupply = 0
	let connectedDemand = 0
	const sinkSeen = new Uint8Array(sinkCount)
	for (let i = 0; i < sourceCount; i++) {
		if (supply[i] <= NEGLIGIBLE) continue
		let connected = false
		for (let j = 0; j < sinkCount; j++) {
			const d = decay[i * sinkCount + j]
			if (d <= 0 || demand[j] <= NEGLIGIBLE) continue
			weight[i * sinkCount + j] = supply[i] * demand[j] * d
			total += weight[i * sinkCount + j]
			connected = true
			sinkSeen[j] = 1
		}
		if (connected) connectedSupply += supply[i]
	}
	if (total <= 0) return weight
	for (let j = 0; j < sinkCount; j++)
		if (sinkSeen[j]) connectedDemand += demand[j]
	const scale = Math.min(connectedSupply, connectedDemand) / total
	for (let i = 0; i < sourceCount; i++) {
		let row = 0
		for (let j = 0; j < sinkCount; j++) {
			weight[i * sinkCount + j] *= scale
			row += weight[i * sinkCount + j]
		}
		if (row > supply[i] && row > 0)
			for (let j = 0; j < sinkCount; j++)
				weight[i * sinkCount + j] *= supply[i] / row
	}
	for (let j = 0; j < sinkCount; j++) {
		let column = 0
		for (let i = 0; i < sourceCount; i++) column += weight[i * sinkCount + j]
		if (column > demand[j] && column > 0)
			for (let i = 0; i < sourceCount; i++)
				weight[i * sinkCount + j] *= demand[j] / column
	}
	return weight
}

function allocate({
	good,
	net,
	distances: paths,
	log,
	exports,
	imports,
}: AllocateParams): number {
	const M = net.length
	const G = GOODS.all.length
	const spec = GOODS.all[good]
	const limit = paths.reachDecimas[good]
	const { distanceElasticity, allocationRounds } = ECONOMY_TUNING
	const sources: number[] = []
	const sinks: number[] = []
	for (let m = 0; m < M; m++) {
		if (net[m] > NEGLIGIBLE) sources.push(m)
		else if (net[m] < -NEGLIGIBLE) sinks.push(m)
	}
	if (sources.length === 0 || sinks.length === 0) return 0
	const supply = Float64Array.from(sources, (m) => net[m])
	const demand = Float64Array.from(sinks, (m) => -net[m])
	const decay = new Float64Array(sources.length * sinks.length)
	sources.forEach((s, i) => {
		sinks.forEach((t, j) => {
			const decimas = paths.decimas[s * M + t]
			if (decimas > limit) return
			decay[i * sinks.length + j] =
				(1 + (spec.carriage * decimas) / spec.value) ** -distanceElasticity
		})
	})
	for (let r = 0; r < allocationRounds; r++) {
		const shipped = round({ supply, demand, decay, sinkCount: sinks.length })
		let any = false
		sources.forEach((s, i) => {
			sinks.forEach((t, j) => {
				const amount = shipped[i * sinks.length + j]
				if (amount <= 0) return
				any = true
				supply[i] -= amount
				demand[j] -= amount
				exports[s * G + good] += amount
				imports[t * G + good] += amount
				log.origin.push(s)
				log.destination.push(t)
				log.good.push(good)
				log.amount.push(amount)
			})
		})
		if (!any) break
	}
	let headroomSupply = 0
	let headroomDemand = 0
	const sinkOpen = new Uint8Array(sinks.length)
	for (let i = 0; i < sources.length; i++) {
		if (supply[i] <= NEGLIGIBLE) continue
		let open = false
		for (let j = 0; j < sinks.length; j++)
			if (decay[i * sinks.length + j] > 0 && demand[j] > NEGLIGIBLE) {
				open = true
				sinkOpen[j] = 1
			}
		if (open) headroomSupply += supply[i]
	}
	for (let j = 0; j < sinks.length; j++)
		if (sinkOpen[j]) headroomDemand += demand[j]
	return Math.min(headroomSupply, headroomDemand)
}

function routes({ log, distances: paths }: RoutesParams): RouteRecords {
	const M = paths.marketCount
	const index = new Map<number, number>()
	const origin: number[] = []
	const destination: number[] = []
	const good: number[] = []
	const amount: number[] = []
	for (let k = 0; k < log.amount.length; k++) {
		const key = (log.good[k] * M + log.origin[k]) * M + log.destination[k]
		const known = index.get(key)
		if (known !== undefined) {
			amount[known] += log.amount[k]
			continue
		}
		index.set(key, origin.length)
		origin.push(log.origin[k])
		destination.push(log.destination[k])
		good.push(log.good[k])
		amount.push(log.amount[k])
	}
	return {
		origin: Int32Array.from(origin),
		destination: Int32Array.from(destination),
		good: Int32Array.from(good),
		amount: Float64Array.from(amount),
		hops: Uint8Array.from(origin, (s, k) => paths.hops[s * M + destination[k]]),
	}
}

function toLinks({
	routes: records,
	distances: paths,
	goodCount: G,
	linkCount,
}: ToLinksParams): Float64Array {
	const M = paths.marketCount
	const flow = new Float64Array(linkCount * G)
	for (let k = 0; k < records.amount.length; k++) {
		const s = records.origin[k]
		const g = records.good[k]
		const amount = records.amount[k]
		for (let t = records.destination[k]; t !== s; ) {
			const e = paths.via[s * M + t]
			flow[e * G + g] += amount
			flow[paths.linkReverse[e] * G + g] -= amount
			t = paths.linkFrom[e]
		}
	}
	return flow
}

export const ROUTING = { distances, allocate, routes, toLinks, newLog }
