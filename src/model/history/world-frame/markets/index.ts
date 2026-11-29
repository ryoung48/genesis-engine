import type { MarketsParams } from "@/model/history/world-frame/markets/types"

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

export const MARKETS = { assign }
