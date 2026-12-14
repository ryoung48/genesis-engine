import { VEC3 } from "@/model/shared/math/vec3"
import type { Vec3 } from "@/model/shared/math/vec3/types"
import { GOODS } from "@/model/society/economy/goods"
import type {
	EnqueueParams,
	ExtendParams,
	LinkParams,
	Nearest,
	NeighboursParams,
	Queue,
	RegionPointParams,
	RelaxParams,
	SearchScope,
	Source,
	SourceParams,
	SupplyGraph,
	SupplyGraphParams,
	SupplyState,
	SupplyStateParams,
	WeightParams,
} from "@/model/society/economy/trade-profile/supply/types"

const SEARCH_SCOPES: readonly SearchScope[] = ["outside", "market"]

// A decima is 14.92 location spacings, the market-link distance unit of the
// retired economy (docs/terrestrial/economy/trade-profiles.md).
const DECIMA_SPACINGS = 14.92

// A good may cost up to 4× its value in transport cost outside its importer's
// market: the retired model's reachMultiple, kept for continuity.
const REACH_MULTIPLE = 4

function locationSpacingKm(params: SupplyGraphParams): number {
	const { provinces, locations, mesh, planetRadiusKm } = params
	const counted = new Uint8Array(locations.count)
	let areaSr = 0
	for (let r = 0; r < mesh.numRegions; r++) {
		const location = locations.regionLocation[r]
		if (location < 0) continue
		if (provinces.desolate[locations.locationProvince[location]]) continue
		areaSr += mesh.regionArea[r]
		counted[location] = 1
	}
	let count = 0
	for (const flag of counted) count += flag
	if (count === 0) return 1
	return Math.sqrt((areaSr * planetRadiusKm * planetRadiusKm) / count)
}

function regionPoint({ mesh, region }: RegionPointParams): Vec3 {
	return VEC3.unit(VEC3.at({ xyz: mesh.r_xyz, cell: region }))
}

function graph(params: SupplyGraphParams): SupplyGraph {
	const {
		provinces,
		sovereign,
		mesh,
		settlementRegions,
		routes,
		planetRadiusKm,
	} = params
	const P = provinces.count
	const decimaKm = DECIMA_SPACINGS * locationSpacingKm(params)
	const state = (p: number) => !provinces.desolate[p] && sovereign[p] >= 0
	const anchors = Array.from({ length: P }, (_, p) => {
		const settled = settlementRegions?.[p] ?? -1
		return regionPoint({
			mesh,
			region: settled >= 0 ? settled : provinces.seeds[p],
		})
	})
	const edges: Map<number, number>[] = Array.from(
		{ length: P },
		() => new Map(),
	)
	const link = ({ a, b, decimas }: LinkParams) => {
		if (a === b) return
		const known = edges[a].get(b)
		if (known === undefined || decimas < known) {
			edges[a].set(b, decimas)
			edges[b].set(a, decimas)
		}
	}
	for (let p = 0; p < P; p++) {
		if (!state(p)) continue
		for (let k = provinces.adjOffset[p]; k < provinces.adjOffset[p + 1]; k++) {
			const q = provinces.adjList[k]
			if (q <= p || !state(q)) continue
			link({
				a: p,
				b: q,
				decimas:
					VEC3.greatCircleKm({
						a: anchors[p],
						b: anchors[q],
						radiusKm: planetRadiusKm,
					}) / decimaKm,
			})
		}
	}
	for (const route of routes) {
		if (!state(route.fromProvince) || !state(route.toProvince)) continue
		let km = 0
		let previous = regionPoint({ mesh, region: route.pathRegions[0] })
		for (let k = 1; k < route.pathRegions.length; k++) {
			const next = regionPoint({ mesh, region: route.pathRegions[k] })
			km += VEC3.greatCircleKm({
				a: previous,
				b: next,
				radiusKm: planetRadiusKm,
			})
			previous = next
		}
		link({
			a: route.fromProvince,
			b: route.toProvince,
			decimas: km / decimaKm,
		})
	}
	const offset = new Int32Array(P + 1)
	for (let p = 0; p < P; p++) offset[p + 1] = offset[p] + edges[p].size
	const list = new Int32Array(offset[P])
	const decimas = new Float64Array(offset[P])
	for (let p = 0; p < P; p++) {
		let e = offset[p]
		for (const [q, d] of [...edges[p]].sort((a, b) => a[0] - b[0])) {
			list[e] = q
			decimas[e++] = d
		}
	}
	return { count: P, offset, list, decimas }
}

function reach(good: number): number {
	const { transportCost, value } = GOODS.all[good]
	return transportCost > 0
		? (REACH_MULTIPLE * value) / transportCost
		: Number.POSITIVE_INFINITY
}

function createQueue(capacity: number): Queue {
	return {
		keys: new Float64Array(capacity),
		values: new Int32Array(capacity),
		size: 0,
	}
}

function enqueue({ queue, key, value }: EnqueueParams): void {
	if (queue.size === queue.keys.length) {
		const keys = new Float64Array(queue.keys.length * 2)
		const values = new Int32Array(queue.keys.length * 2)
		keys.set(queue.keys)
		values.set(queue.values)
		queue.keys = keys
		queue.values = values
	}
	const { keys, values } = queue
	let i = queue.size++
	while (i > 0) {
		const parent = (i - 1) >> 1
		if (keys[parent] <= key) break
		keys[i] = keys[parent]
		values[i] = values[parent]
		i = parent
	}
	keys[i] = key
	values[i] = value
}

function dequeue(queue: Queue): number {
	const { keys, values } = queue
	const top = values[0]
	const n = --queue.size
	const key = keys[n]
	const value = values[n]
	let i = 0
	for (;;) {
		let child = 2 * i + 1
		if (child >= n) break
		if (child + 1 < n && keys[child + 1] < keys[child]) child++
		if (keys[child] >= key) break
		keys[i] = keys[child]
		values[i] = values[child]
		i = child
	}
	keys[i] = key
	values[i] = value
	return top
}

function relax({
	graph,
	good,
	provinceMarket,
	scope,
	nearest,
	seeds,
	queue,
}: RelaxParams): void {
	const { source, decimas } = nearest
	const cap = scope === "outside" ? reach(good) : Number.POSITIVE_INFINITY
	queue.size = 0
	for (const p of seeds) {
		if (scope === "market" && provinceMarket[p] < 0) continue
		source[p] = p
		decimas[p] = 0
		enqueue({ queue, key: 0, value: p })
	}
	while (queue.size > 0) {
		const key = queue.keys[0]
		const u = dequeue(queue)
		if (key > decimas[u]) continue
		for (let e = graph.offset[u]; e < graph.offset[u + 1]; e++) {
			const v = graph.list[e]
			if (scope === "market" && provinceMarket[v] !== provinceMarket[u])
				continue
			const next = decimas[u] + graph.decimas[e]
			if (next > cap) continue
			if (next < decimas[v] || (next === decimas[v] && source[u] < source[v])) {
				decimas[v] = next
				source[v] = source[u]
				enqueue({ queue, key: next, value: v })
			}
		}
	}
}

function extend({ state, good, provinces }: ExtendParams): void {
	if (GOODS.all[good].local) return
	for (const scope of SEARCH_SCOPES)
		relax({
			graph: state.graph,
			good,
			provinceMarket: state.provinceMarket,
			scope,
			nearest: scope === "outside" ? state.outside[good] : state.inMarket[good],
			seeds: provinces,
			queue: state.queue,
		})
}

function empty(count: number): Nearest {
	return {
		source: new Int32Array(count).fill(-1),
		decimas: new Float64Array(count).fill(Number.POSITIVE_INFINITY),
	}
}

function create({
	graph,
	exporter,
	provinceMarket,
}: SupplyStateParams): SupplyState {
	const state: SupplyState = {
		graph,
		queue: createQueue(graph.count + graph.list.length),
		exporter,
		provinceMarket,
		outside: [],
		inMarket: [],
	}
	const P = graph.count
	const G = GOODS.all.length
	for (const { index: good, local } of GOODS.all) {
		if (local) continue
		state.outside[good] = empty(P)
		state.inMarket[good] = empty(P)
		const seeds: number[] = []
		for (let p = 0; p < P; p++) if (exporter[p * G + good]) seeds.push(p)
		extend({ state, good, provinces: seeds })
	}
	return state
}

function weight({ good, decimas }: WeightParams): number {
	const { transportCost, value } = GOODS.all[good]
	return 1 / (1 + (transportCost * decimas) / value)
}

function source({ state, province: p, good }: SourceParams): Source {
	const G = GOODS.all.length
	if (state.exporter[p * G + good])
		return { scope: "own", partner: p, decimas: 0, weight: 1 }
	if (GOODS.all[good].local)
		return { scope: "none", partner: -1, decimas: 0, weight: 0 }
	for (const [scope, nearest] of [
		["market", state.inMarket[good]],
		["outside", state.outside[good]],
	] as const) {
		const partner = nearest.source[p]
		if (partner < 0 || partner === p) continue
		const decimas = nearest.decimas[p]
		return {
			scope:
				state.provinceMarket[p] >= 0 &&
				state.provinceMarket[partner] === state.provinceMarket[p]
					? "market"
					: scope,
			partner,
			decimas,
			weight: weight({ good, decimas }),
		}
	}
	return { scope: "none", partner: -1, decimas: 0, weight: 0 }
}

function neighbours({
	graph,
	settlements,
	count,
}: NeighboursParams): Int32Array {
	const P = graph.count
	const isSettlement = new Uint8Array(P)
	for (const p of settlements) isSettlement[p] = 1
	const result = new Int32Array(settlements.length * count).fill(-1)
	const decimas = new Float64Array(P).fill(Number.POSITIVE_INFINITY)
	const done = new Uint8Array(P)
	const touched: number[] = []
	const queue = createQueue(P + graph.list.length)
	settlements.forEach((origin, i) => {
		queue.size = 0
		decimas[origin] = 0
		touched.push(origin)
		enqueue({ queue, key: 0, value: origin })
		let found = 0
		while (queue.size > 0 && found < count) {
			const key = queue.keys[0]
			const u = dequeue(queue)
			if (done[u] || key > decimas[u]) continue
			done[u] = 1
			if (u !== origin && isSettlement[u]) result[i * count + found++] = u
			for (let e = graph.offset[u]; e < graph.offset[u + 1]; e++) {
				const v = graph.list[e]
				const next = decimas[u] + graph.decimas[e]
				if (next < decimas[v]) {
					if (decimas[v] === Number.POSITIVE_INFINITY) touched.push(v)
					decimas[v] = next
					enqueue({ queue, key: next, value: v })
				}
			}
		}
		for (const p of touched) {
			decimas[p] = Number.POSITIVE_INFINITY
			done[p] = 0
		}
		touched.length = 0
	})
	return result
}

export const SUPPLY = {
	graph,
	create,
	extend,
	source,
	neighbours,
	reach,
}
