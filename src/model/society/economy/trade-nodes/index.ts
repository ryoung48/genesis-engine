import { TECH_EFFECTS } from "@/model/history/sim/engine/tech-effects"
import { VEC3 } from "@/model/shared/math/vec3"
import { PriorityHeap } from "@/model/shared/min-heap"
import { GOODS } from "@/model/society/economy/goods"
import type {
	CandidateLinksParams,
	MarketOutputParams,
	NodeDistanceParams,
	ProvinceLeg,
	Reach,
	ReachParams,
	TradeFlowParams,
	TradeFlows,
	TradeLink,
	TradeLinkKind,
	TradeNetwork,
	TradeNetworkParams,
} from "@/model/society/economy/trade-nodes/types"
import { TRANSPORT } from "@/model/society/infrastructure/transport"

const G = GOODS.all.length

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

const RANK: Record<TradeLinkKind, number> = { land: 0, river: 1, sea: 2 }

function wettest(kinds: readonly TradeLinkKind[]): TradeLinkKind {
	return kinds.reduce((a, b) => (RANK[b] > RANK[a] ? b : a))
}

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
	const { provinces, markets, routes, r_xyz, planetRadiusKm } = params
	const { count, seeds, adjOffset, adjList } = provinces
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
				roadKm: km(seeds[p], seeds[q]) * COST[kind],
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

// Cheapest way from each province to the center of its own market.
function reachCenters({ legs, markets, centers }: ReachParams): Reach {
	const roadKm = new Float64Array(markets.length).fill(Number.POSITIVE_INFINITY)
	const kind = new Array<TradeLinkKind>(markets.length).fill("land")
	const heap = new PriorityHeap<number>()
	for (const center of centers) {
		roadKm[center] = 0
		heap.push(0, center)
	}
	for (let next = heap.pop(); next; next = heap.pop()) {
		const p = next.value
		if (next.key > roadKm[p]) continue
		for (const leg of legs[p]) {
			const total = next.key + leg.roadKm
			if (markets[leg.to] !== markets[p] || total >= roadKm[leg.to]) continue
			roadKm[leg.to] = total
			kind[leg.to] = wettest([kind[p], leg.kind])
			heap.push(total, leg.to)
		}
	}
	return { roadKm, kind }
}

// The cheapest way between each two markets that touch or share a route.
function candidateLinks({
	legs,
	markets,
	centers,
	nodeOf,
	reach,
}: CandidateLinksParams): ProvinceLeg[] {
	const best = new Map<number, ProvinceLeg>()
	legs.forEach((own, p) => {
		for (const leg of own) {
			if (markets[leg.to] === markets[p] || nodeOf[p] > nodeOf[leg.to]) continue
			const roadKm = reach.roadKm[p] + leg.roadKm + reach.roadKm[leg.to]
			const key = nodeOf[p] * centers.length + nodeOf[leg.to]
			if (roadKm >= (best.get(key)?.roadKm ?? Number.POSITIVE_INFINITY))
				continue
			best.set(key, {
				from: nodeOf[p],
				to: nodeOf[leg.to],
				roadKm,
				kind: wettest([reach.kind[p], leg.kind, reach.kind[leg.to]]),
			})
		}
	})
	return [...best.values()]
}

function nodeDistances({ links, count }: NodeDistanceParams): Float64Array[] {
	const next: ProvinceLeg[][] = Array.from(
		{ length: count },
		(): ProvinceLeg[] => [],
	)
	for (const link of links) {
		next[link.from].push(link)
		next[link.to].push({ ...link, from: link.to, to: link.from })
	}
	return next.map((_, source) => {
		const roadKm = new Float64Array(count).fill(Number.POSITIVE_INFINITY)
		const heap = new PriorityHeap<number>()
		roadKm[source] = 0
		heap.push(0, source)
		for (let at = heap.pop(); at; at = heap.pop()) {
			if (at.key > roadKm[at.value]) continue
			for (const link of next[at.value]) {
				const total = at.key + link.roadKm
				if (total >= roadKm[link.to]) continue
				roadKm[link.to] = total
				heap.push(total, link.to)
			}
		}
		return roadKm
	})
}

// Markets as trade nodes. A link stays only where no way through a third market
// is cheaper. Value always runs toward the node with more city population in
// reach, so it can never run in a circle.
function network(params: TradeNetworkParams): TradeNetwork {
	const { markets, urbanPopulation } = params
	const centers = Int32Array.from(
		new Set(markets.filter((center) => center >= 0)),
	).sort()
	const nodeAt = new Map(Array.from(centers, (center, node) => [center, node]))
	const nodeOf = markets.map((center) => nodeAt.get(center) ?? -1)
	const townPopulation = new Float64Array(centers.length)
	nodeOf.forEach((node, p) => {
		if (node >= 0) townPopulation[node] += urbanPopulation[p]
	})
	const legs = provinceLegs(params)
	const reach = reachCenters({ legs, markets, centers })
	const candidates = candidateLinks({ legs, markets, centers, nodeOf, reach })
	const distance = nodeDistances({ links: candidates, count: centers.length })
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
	const links = candidates
		.filter(({ from, to, roadKm }) => distance[from][to] >= roadKm)
		.map(
			(link): TradeLink =>
				rank[link.from] < rank[link.to]
					? link
					: { ...link, from: link.to, to: link.from },
		)
		.sort((a, b) => rank[a.from] - rank[b.from] || rank[a.to] - rank[b.to])
	return { centers, nodeOf, townPopulation, links }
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

// One pass from the most remote node to the greatest cities. A node keeps the
// share its own towns pull and sends the rest on, split by the pull of the
// towns ahead; carriage eats part of it on the way.
function flows({
	network: { townPopulation, links },
	made,
}: TradeFlowParams): TradeFlows {
	const passing = made.slice()
	const carried = new Float64Array(links.length * G)
	const pull = links.map(
		({ to, roadKm }) => townPopulation[to] * Math.exp(-roadKm / PULL_FADE_KM),
	)
	const ahead = new Float64Array(townPopulation.length)
	links.forEach(({ from }, i) => {
		ahead[from] += pull[i]
	})
	links.forEach(({ from, to, roadKm }, i) => {
		const share = pull[i] / (townPopulation[from] + ahead[from])
		for (let g = 0; g < G; g++) {
			const lost = GRAIN_COST_PER_KM * GOODS.all[g].freight * roadKm
			const value = (passing[from * G + g] * share) / (1 + lost)
			carried[i * G + g] = value
			passing[to * G + g] += value
		}
	})
	return { passing, carried }
}

export const TRADE_NODES = { network, made, flows }
