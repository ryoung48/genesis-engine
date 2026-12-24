import { TECH_EFFECTS } from "@/model/history/sim/engine/tech-effects"
import { VEC3 } from "@/model/shared/math/vec3"
import { DistanceHeap } from "@/model/shared/min-heap"
import { GOODS } from "@/model/society/economy/goods"
import type {
	LegGraph,
	MarketOutputParams,
	MarketPairsParams,
	ProvinceLeg,
	Reach,
	ReachParams,
	SpareParams,
	TradeFlowParams,
	TradeFlows,
	TradeLink,
	TradeLinkKind,
	TradeNetwork,
	TradeNetworkParams,
} from "@/model/society/economy/trade-nodes/types"
import { TRANSPORT } from "@/model/society/infrastructure/transport"

const G = GOODS.all.length
const FOODS = GOODS.all.filter(({ food }) => food).map(({ index }) => index)
const LOCAL = GOODS.all.filter(({ local }) => local).map(({ index }) => index)

// Diocletian's price edict, in denarii per kg of wheat per km: wagon 0.035, river
// 0.0034 down and 0.0068 up, sea 0.00067 (Scheidel 2014).
const COST: Record<TradeLinkKind, number> = {
	land: 1,
	river: 0.0051 / 0.035,
	sea: 0.00067 / 0.035,
}
const SEA_ROUTE = 2
// Design values: how fast a city's pull fades with road-equivalent distance,
// when a node is ranked by the cities it can reach and when it splits its value
// among the nodes ahead.
const ACCESS_FADE_KM = 600
const PULL_FADE_KM = 300
// Carting wheat 100 Roman miles (148 km) cost 55% of its value (Duncan-Jones 1982).
const GRAIN_COST_PER_KM = 0.55 / 148

// Design value: a link is dropped where going through a third market is at most
// this much longer, so main routes are drawn once.
const DETOUR = 1.05

// Design value, in road-equivalent km: a market whose center lies on the straight
// way is called at even when its center is this much further inland, there and back.
const CALL_KM = 100

// A way is named for its wettest leg.
const KINDS: readonly TradeLinkKind[] = ["land", "river", "sea"]

// Rivers that run through each province, for legs a barge can follow.
function riversOf({
	provinces,
	riverId,
	riverVisible,
}: TradeNetworkParams): Map<number, Set<number>> {
	const rivers = new Map<number, Set<number>>()
	provinces.regionProvince.forEach((province, region) => {
		if (province < 0 || !riverVisible[region] || riverId[region] < 0) return
		const own = rivers.get(province) ?? new Set()
		own.add(riverId[region])
		rivers.set(province, own)
	})
	return rivers
}

// Every way to move goods between two provinces that belong to markets: over a
// shared border, down a shared river, and along each road and sea route.
function provinceLegs(params: TradeNetworkParams): ProvinceLeg[][] {
	const { provinces, places, markets, routes, r_xyz, planetRadiusKm } = params
	const { count, adjOffset, adjList } = provinces
	const rivers = riversOf(params)
	const km = (a: number, b: number) =>
		VEC3.greatCircleKm({
			a: VEC3.at({ xyz: r_xyz, cell: a }),
			b: VEC3.at({ xyz: r_xyz, cell: b }),
			radiusKm: planetRadiusKm,
		})
	const legs: ProvinceLeg[][] = Array.from(
		{ length: count },
		(): ProvinceLeg[] => [],
	)
	for (let p = 0; p < count; p++) {
		if (markets[p] < 0) continue
		const own = rivers.get(p)
		for (let i = adjOffset[p]; i < adjOffset[p + 1]; i++) {
			const q = adjList[i]
			if (markets[q] < 0) continue
			const other = rivers.get(q)
			const kind =
				own && other && [...own].some((river) => other.has(river))
					? "river"
					: "land"
			legs[p].push({
				from: p,
				to: q,
				roadKm: km(places[p], places[q]) * COST[kind],
				kind,
			})
		}
	}
	TRANSPORT.forEachRoute({
		routes,
		callback: ({ fromProvince, toProvince, kind: route, pathRegions }) => {
			if (
				fromProvince === toProvince ||
				markets[fromProvince] < 0 ||
				markets[toProvince] < 0
			)
				return
			const kind = route === SEA_ROUTE ? "sea" : "land"
			let length = 0
			for (let i = 1; i < pathRegions.length; i++)
				length += km(pathRegions[i - 1], pathRegions[i])
			const roadKm = length * COST[kind]
			legs[fromProvince].push({
				from: fromProvince,
				to: toProvince,
				roadKm,
				kind,
			})
			legs[toProvince].push({
				from: toProvince,
				to: fromProvince,
				roadKm,
				kind,
			})
		},
	})
	return legs
}

// The cheapest leg between each two provinces, flat for the searches below.
function legGraph(legs: readonly ProvinceLeg[][]): LegGraph {
	const cheapest = legs.map((own) => {
		const best = new Map<number, ProvinceLeg>()
		for (const leg of own)
			if (leg.roadKm < (best.get(leg.to)?.roadKm ?? Number.POSITIVE_INFINITY))
				best.set(leg.to, leg)
		return [...best.values()]
	})
	const offset = new Int32Array(legs.length + 1)
	cheapest.forEach((own, p) => {
		offset[p + 1] = offset[p] + own.length
	})
	const flat = cheapest.flat()
	return {
		offset,
		to: Int32Array.from(flat, ({ to }) => to),
		roadKm: Float64Array.from(flat, ({ roadKm }) => roadKm),
		kind: Uint8Array.from(flat, ({ kind }) => KINDS.indexOf(kind)),
	}
}

// The cheapest way from each market center to every other.
function reachCenters({ graph, centers }: ReachParams): Reach[] {
	const { offset, to, roadKm: legKm, kind: legKind } = graph
	const roadKm = new Float64Array(offset.length - 1)
	const kind = new Uint8Array(roadKm.length)
	const heap = new DistanceHeap()
	return Array.from(centers, (center) => {
		roadKm.fill(Number.POSITIVE_INFINITY)
		roadKm[center] = 0
		kind[center] = 0
		heap.push(0, center)
		while (heap.size > 0) {
			const key = heap.key
			const p = heap.pop()
			if (key > roadKm[p]) continue
			for (let i = offset[p]; i < offset[p + 1]; i++) {
				const total = key + legKm[i]
				if (total >= roadKm[to[i]]) continue
				roadKm[to[i]] = total
				kind[to[i]] = Math.max(kind[p], legKind[i])
				heap.push(total, to[i])
			}
		}
		return {
			roadKm: Float64Array.from(centers, (other) => roadKm[other]),
			kind: Uint8Array.from(centers, (other) => kind[other]),
		}
	})
}

// Every two markets that touch or share a route.
function marketPairs({ legs, nodeOf, count }: MarketPairsParams): number[][] {
	const pairs = new Set<number>()
	legs.forEach((own, p) => {
		for (const { to } of own)
			if (nodeOf[p] < nodeOf[to]) pairs.add(nodeOf[p] * count + nodeOf[to])
	})
	return Array.from(pairs, (key) => [Math.floor(key / count), key % count])
}

// Markets as trade nodes, linked by the cheapest way between their centers over
// all served land and routes. A link stays only where every way through a third
// market is clearly longer, and stops at the centers it would otherwise pass. Value always runs toward the node with more city population in
// reach, so it can never run in a circle.
function network(params: TradeNetworkParams): TradeNetwork {
	const { markets, population: people, urbanPopulation } = params
	const centers = Int32Array.from(
		new Set(markets.filter((center) => center >= 0)),
	).sort()
	const nodeAt = new Map(Array.from(centers, (center, node) => [center, node]))
	const nodeOf = markets.map((center) => nodeAt.get(center) ?? -1)
	const population = new Float64Array(centers.length)
	const townPopulation = new Float64Array(centers.length)
	nodeOf.forEach((node, p) => {
		if (node < 0) return
		population[node] += people[p]
		townPopulation[node] += urbanPopulation[p]
	})
	const legs = provinceLegs(params)
	const graph = legGraph(legs)
	const reach = reachCenters({ graph, centers })
	const distance = reach.map(({ roadKm }) => roadKm)
	const access = distance.map((roadKm) =>
		roadKm.reduce(
			(sum, km, node) =>
				sum + townPopulation[node] * Math.exp(-km / ACCESS_FADE_KM),
			0,
		),
	)
	const order = Array.from(centers.keys()).sort(
		(a, b) => access[a] - access[b] || a - b,
	)
	const rank = new Int32Array(centers.length)
	order.forEach((node, i) => {
		rank[node] = i
	})
	const points = Array.from(centers, (center) =>
		VEC3.at({ xyz: params.r_xyz, cell: params.places[center] }),
	)
	const kmBetween = (a: number, b: number) =>
		VEC3.greatCircleKm({
			a: points[a],
			b: points[b],
			radiusKm: params.planetRadiusKm,
		})
	const links = marketPairs({ legs, nodeOf, count: centers.length })
		.filter(([a, b]) => {
			const limit = distance[a][b] * DETOUR
			const straight = kmBetween(a, b)
			return distance[a].every((km, via) => {
				if (via === a || via === b) return true
				const extra = km + distance[via][b] - limit
				if (extra <= 0) return false
				return (
					extra > CALL_KM ||
					(rank[via] - rank[a]) * (rank[b] - rank[via]) <= 0 ||
					kmBetween(a, via) + kmBetween(via, b) > straight * DETOUR
				)
			})
		})
		.map(([a, b]): TradeLink => {
			const [from, to] = rank[a] < rank[b] ? [a, b] : [b, a]
			return {
				from,
				to,
				roadKm: distance[a][b],
				kind: KINDS[reach[a].kind[b]],
			}
		})
		.sort((a, b) => rank[a.from] - rank[b.from] || rank[a.to] - rank[b.to])
	return { centers, nodeOf, population, townPopulation, links }
}

// What each market makes of each good: people × what each makes × price.
function made({
	network: { centers, nodeOf },
	goodShares,
	population,
	techLevel,
	leaderLevel,
}: MarketOutputParams): Float64Array {
	const prices = GOODS.all.map((good) =>
		GOODS.price({ good: good.index, leaderLevel }),
	)
	const result = new Float64Array(centers.length * G)
	nodeOf.forEach((node, p) => {
		if (node < 0 || !Number.isFinite(techLevel[p])) return
		const output =
			population[p] * TECH_EFFECTS.productivity({ techLevel: techLevel[p] })
		for (let g = 0; g < G; g++)
			result[node * G + g] += output * goodShares[p * G + g] * prices[g]
	})
	return result
}

// What a market can send on. Its own people eat first, at the world's average
// for each head, out of everything it has to eat; clay and the like stay where
// they are dug.
function spare({ has, eaten }: SpareParams): Float64Array {
	const result = has.slice()
	const food = FOODS.reduce((sum, g) => sum + has[g], 0)
	const left = food > 0 ? Math.max(0, 1 - eaten / food) : 0
	for (const g of FOODS) result[g] *= left
	for (const g of LOCAL) result[g] = 0
	return result
}

// One pass from the most remote node to the greatest cities. A node uses its own
// food, keeps the share of the rest that its towns pull and sends the remainder
// on, split by the pull of the towns ahead; carriage eats part of it on the way.
function flows({
	network: { population, townPopulation, links },
	made,
}: TradeFlowParams): TradeFlows {
	const passing = made.slice()
	const carried = new Float64Array(links.length * G)
	const food = made.reduce(
		(sum, value, i) => (GOODS.all[i % G].food ? sum + value : sum),
		0,
	)
	const foodPerHead = food / population.reduce((sum, people) => sum + people, 0)
	const pull = links.map(
		({ to, roadKm }) => townPopulation[to] * Math.exp(-roadKm / PULL_FADE_KM),
	)
	const ahead = new Float64Array(townPopulation.length)
	links.forEach(({ from }, i) => {
		ahead[from] += pull[i]
	})
	const sent = new Map<number, Float64Array>()
	links.forEach(({ from, to, roadKm }, i) => {
		const own =
			sent.get(from) ??
			spare({
				has: passing.subarray(from * G, (from + 1) * G),
				eaten: foodPerHead * population[from],
			})
		sent.set(from, own)
		const share = pull[i] / (townPopulation[from] + ahead[from])
		for (let g = 0; g < G; g++) {
			const lost = GRAIN_COST_PER_KM * GOODS.all[g].freight * roadKm
			const value = (own[g] * share) / (1 + lost)
			carried[i * G + g] = value
			passing[to * G + g] += value
		}
	})
	return { passing, carried }
}

export const TRADE_NODES = { network, made, flows }
