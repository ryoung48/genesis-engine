import { VEC3 } from "@/model/shared/math/vec3"
import type {
	MarketLinks,
	MarketLinksParams,
	MarketsParams,
} from "@/model/society/economy/markets/types"

const CORE_SIZE = 45
const MIN_CENTER_URBAN_POPULATION = 1_000

function assign({
	graph,
	urbanPopulation,
	provinceNation,
}: MarketsParams): Int32Array {
	const { adjOffset, adjList, desolate } = graph
	const isStateLand = (province: number) =>
		!desolate[province] && provinceNation[province] >= 0
	const linksOf = (province: number): Int32Array =>
		adjList
			.subarray(
				adjOffset[province],
				isStateLand(province) ? adjOffset[province + 1] : adjOffset[province],
			)
			.filter(isStateLand)
	const urbanCenters: number[] = []
	for (let province = 0; province < urbanPopulation.length; province++)
		if (
			!desolate[province] &&
			urbanPopulation[province] >= MIN_CENTER_URBAN_POPULATION
		)
			urbanCenters.push(province)
	urbanCenters.sort((a, b) => urbanPopulation[b] - urbanPopulation[a] || a - b)

	const absorbed = new Uint8Array(urbanPopulation.length)
	const seeds: number[] = []
	for (const seed of urbanCenters) {
		if (absorbed[seed]) continue
		seeds.push(seed)
		const core = new Set([seed])
		for (const province of core) {
			if (core.size >= CORE_SIZE) break
			for (const neighbor of linksOf(province)) {
				if (core.size >= CORE_SIZE) break
				core.add(neighbor)
			}
		}
		for (const province of core) absorbed[province] = 1
	}

	const assignment = new Int32Array(urbanPopulation.length).fill(-1)
	for (const seed of seeds) assignment[seed] = seed
	const frontier = [...seeds]
	for (let head = 0; head < frontier.length; head++) {
		const province = frontier[head]
		for (const neighbor of linksOf(province)) {
			if (assignment[neighbor] >= 0) continue
			assignment[neighbor] = assignment[province]
			frontier.push(neighbor)
		}
	}
	const centerOfSeed = new Map<number, number>()
	for (const city of urbanCenters) {
		const seed = assignment[city]
		if (!centerOfSeed.has(seed)) centerOfSeed.set(seed, city)
	}
	return assignment.map((seed) => centerOfSeed.get(seed) ?? -1)
}

const DECIMA_SPACINGS = 14.92
const MAX_DECIMAS = 10

function locationSpacingKm({
	provinces,
	locations,
	mesh,
	planetRadiusKm,
}: MarketLinksParams): number {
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

function links(params: MarketLinksParams): MarketLinks {
	const { provinceMarket, provinces, mesh, settlementRegions, planetRadiusKm } =
		params
	const centerList: number[] = []
	for (let p = 0; p < provinceMarket.length; p++)
		if (provinceMarket[p] === p) centerList.push(p)
	const centers = Int32Array.from(centerList)
	const marketOfCenter = new Int32Array(provinces.count).fill(-1)
	centers.forEach((center, m) => {
		marketOfCenter[center] = m
	})
	const neighbours: Set<number>[] = Array.from(
		{ length: centers.length },
		() => new Set<number>(),
	)
	for (let p = 0; p < provinces.count; p++) {
		const center = provinceMarket[p]
		if (center < 0) continue
		const m = marketOfCenter[center]
		for (let k = provinces.adjOffset[p]; k < provinces.adjOffset[p + 1]; k++) {
			const otherCenter = provinceMarket[provinces.adjList[k]]
			if (otherCenter < 0 || otherCenter === center) continue
			neighbours[m].add(marketOfCenter[otherCenter])
		}
	}
	const anchor = (center: number): [number, number, number] => {
		const settled = settlementRegions?.[center] ?? -1
		const r = settled >= 0 ? settled : provinces.seeds[center]
		return [mesh.r_xyz[3 * r], mesh.r_xyz[3 * r + 1], mesh.r_xyz[3 * r + 2]]
	}
	const points = Array.from(centers, (center) => VEC3.unit(anchor(center)))
	const decimaKm = DECIMA_SPACINGS * locationSpacingKm(params)
	const linkOffset = new Int32Array(centers.length + 1)
	const list: number[] = []
	const decimas: number[] = []
	for (let m = 0; m < centers.length; m++) {
		for (const n of [...neighbours[m]].sort((a, b) => a - b)) {
			list.push(n)
			const km = VEC3.greatCircleKm({
				a: points[m],
				b: points[n],
				radiusKm: planetRadiusKm,
			})
			decimas.push(Math.min(MAX_DECIMAS, km / decimaKm))
		}
		linkOffset[m + 1] = list.length
	}
	return {
		centers,
		marketOfCenter,
		linkOffset,
		linkList: Int32Array.from(list),
		linkDecimas: Float32Array.from(decimas),
	}
}

export const MARKETS = { assign, links }
