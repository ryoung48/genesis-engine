import { TERRAIN } from "@/model/history/sim/engine/terrain"
import type {
	TopographyLabel,
	VegetationLabel,
} from "@/model/history/sim/engine/terrain/types"
import type {
	BaseEdgesParams,
	CultureEdgesParams,
	FaithEdgesParams,
	MergeLinksParams,
	RegionKmParams,
	RouteLink,
	RouteLinksParams,
	TravelEdges,
} from "@/model/history/sim/travel-cost/types"
import { VEC3 } from "@/model/shared/math/vec3"
import { FARMING_WAY_OF_LIFE } from "@/model/society/farming/way-of-life"
import { ROUTE_TUNING } from "@/model/society/infrastructure/trade/routing/route-tuning"
import { TRANSPORT } from "@/model/society/infrastructure/transport"

const TOPOGRAPHY_FACTOR: Partial<Record<TopographyLabel, number>> = {
	flat: 1,
	plateau: 1.7,
	hill: 2.2,
	marsh: 3.5,
	mountains: 8,
}

const VEGETATION_FACTOR: Partial<Record<VegetationLabel, number>> = {
	grasslands: 1,
	woods: 1.5,
	sparse: 1.7,
	forest: 1.9,
	jungle: 4.5,
	desert: 6,
}

const MIN_COEFFICIENT = 0.5
const RIVER_FACTOR = 0.9
const COASTAL_FACTOR = 0.8
const LIVELIHOOD_BOUNDARY = 2
const FAITH_SLOPE = 0.42

function provinceFactors(params: CultureEdgesParams): Float64Array {
	const { provinces } = params
	const terrain = TERRAIN.provinceTerrain({
		topography: params.topography,
		vegetation: params.vegetation,
		seeds: provinces.seeds,
	})
	const river = new Uint8Array(provinces.count)
	const coast = new Uint8Array(provinces.count)
	for (let region = 0; region < provinces.regionProvince.length; region++) {
		const province = provinces.regionProvince[region]
		if (province < 0) continue
		if (params.riverVisible[region]) river[province] = 1
		if (params.coastal[region]) coast[province] = 1
	}
	const factor = new Float64Array(provinces.count)
	for (let p = 0; p < provinces.count; p++) {
		const labels = TERRAIN.labels({
			topography: terrain.topography[p],
			vegetation: terrain.vegetation[p],
		})
		const t = TOPOGRAPHY_FACTOR[labels.topography] ?? 1
		const v = VEGETATION_FACTOR[labels.vegetation] ?? 1
		let value = Math.max(t, v) + MIN_COEFFICIENT * (Math.min(t, v) - 1)
		if (river[p]) value *= RIVER_FACTOR
		if (coast[p]) value *= COASTAL_FACTOR
		factor[p] = value
	}
	return factor
}

function regionKm({ params, a, b }: RegionKmParams): number {
	return VEC3.greatCircleKm({
		a: VEC3.at({ xyz: params.r_xyz, cell: a }),
		b: VEC3.at({ xyz: params.r_xyz, cell: b }),
		radiusKm: params.radiusKm,
	})
}

function baseEdges({ params, edgeFactor }: BaseEdgesParams): TravelEdges {
	const { adjOffset, adjList, seeds } = params.provinces
	const cost = new Float64Array(adjList.length)
	for (let from = 0; from < params.provinces.count; from++) {
		for (let j = adjOffset[from]; j < adjOffset[from + 1]; j++) {
			const to = adjList[j]
			cost[j] =
				regionKm({ params, a: seeds[from], b: seeds[to] }) *
				edgeFactor({ from, to })
		}
	}
	return { adjOffset, adjList, cost }
}

function livelihoodModes(params: CultureEdgesParams): string[] | null {
	const field = params.wayOfLife
	if (!field) return null
	const modes = new Array<string>(params.provinces.count)
	for (let p = 0; p < modes.length; p++)
		modes[p] = FARMING_WAY_OF_LIFE.modeOf({ field, province: p })
	return modes
}

function cultureEdges(params: CultureEdgesParams): TravelEdges {
	const factor = provinceFactors(params)
	const modes = livelihoodModes(params)
	return baseEdges({
		params,
		edgeFactor: ({ from, to }) => {
			const crossing =
				modes !== null &&
				modes[from] !== "uninhabited" &&
				modes[to] !== "uninhabited" &&
				modes[from] !== modes[to]
			return factor[to] * (crossing ? LIVELIHOOD_BOUNDARY : 1)
		},
	})
}

function routeLink({ params, route }: RouteLinksParams): RouteLink | null {
	const { inhabited, provinces } = params
	if (route.fromProvince === route.toProvince) return null
	if (!inhabited[route.fromProvince] || !inhabited[route.toProvince])
		return null
	const path = route.pathRegions
	let km = 0
	for (let i = 0; i < path.length; i++) {
		const province = provinces.regionProvince[path[i]]
		if (province >= 0 && !inhabited[province]) return null
		if (i > 0) km += regionKm({ params, a: path[i - 1], b: path[i] })
	}
	if (path.length < 2)
		km = regionKm({
			params,
			a: provinces.seeds[route.fromProvince],
			b: provinces.seeds[route.toProvince],
		})
	const edgeCost =
		route.kind === TRANSPORT.ROUTE_SEA
			? ROUTE_TUNING.sea.newEdgeCost
			: ROUTE_TUNING.land.existingEdgeCost
	return { a: route.fromProvince, b: route.toProvince, cost: km * edgeCost }
}

function mergeLinks({ base, links }: MergeLinksParams): TravelEdges {
	const count = base.adjOffset.length - 1
	const extra = new Int32Array(count)
	for (const link of links) {
		extra[link.a]++
		extra[link.b]++
	}
	const adjOffset = new Int32Array(count + 1)
	for (let p = 0; p < count; p++)
		adjOffset[p + 1] =
			adjOffset[p] + base.adjOffset[p + 1] - base.adjOffset[p] + extra[p]
	const adjList = new Int32Array(adjOffset[count])
	const cost = new Float64Array(adjOffset[count])
	const cursor = new Int32Array(count)
	for (let p = 0; p < count; p++) {
		let at = adjOffset[p]
		for (let j = base.adjOffset[p]; j < base.adjOffset[p + 1]; j++) {
			adjList[at] = base.adjList[j]
			cost[at++] = base.cost[j]
		}
		cursor[p] = at
	}
	for (const { a, b, cost: linkCost } of links) {
		adjList[cursor[a]] = b
		cost[cursor[a]++] = linkCost
		adjList[cursor[b]] = a
		cost[cursor[b]++] = linkCost
	}
	return { adjOffset, adjList, cost }
}

function seaLinks(params: FaithEdgesParams): RouteLink[] {
	const links: RouteLink[] = []
	for (const route of params.routes) {
		if (route.kind !== TRANSPORT.ROUTE_SEA) continue
		const link = routeLink({ params, route })
		if (link) links.push(link)
	}
	return links
}

function faithEdges(params: FaithEdgesParams): TravelEdges {
	const factor = provinceFactors(params)
	const base = baseEdges({
		params,
		edgeFactor: ({ to }) => 1 + (factor[to] - 1) * FAITH_SLOPE,
	})
	const links: RouteLink[] = []
	for (const route of params.routes) {
		const link = routeLink({ params, route })
		if (link) links.push(link)
	}
	return mergeLinks({ base, links })
}

export const TRAVEL_COST = {
	cultureEdges,
	faithEdges,
	seaLinks,
}
