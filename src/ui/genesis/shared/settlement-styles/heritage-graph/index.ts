import { CLASSIFICATION } from "@/model/geography/terrain/classification"
import { TRAVEL_COST } from "@/model/history/sim/travel-cost"
import { VEC3 } from "@/model/shared/math/vec3"
import type { Vec3 } from "@/model/shared/math/vec3/types"
import type {
	GapParams,
	HeritageGraph,
	HeritageLink,
	HeritagePair,
	Homelands,
	HomelandsParams,
	LinkCostParams,
	PeopledWorld,
	ProvinceVecParams,
} from "@/ui/genesis/shared/settlement-styles/heritage-graph/types"
import { STYLE_AFFINITY } from "@/ui/genesis/shared/settlement-styles/style-affinity"
import type { StyleClimate } from "@/ui/genesis/shared/settlement-styles/types"

/** Customs cross seas and empty land up to this wide. */
const MAX_GAP_KM = 1_200
/** Only the nearest homelands are searched for a crossing. */
const GAP_NEIGHBOURS = 12
const GAP_FACTOR = 2
const NEAR_CLIMATE_FACTOR = 1.5
const FAR_CLIMATE_FACTOR = 4
const HIGH_GROUND: ReadonlySet<number> = new Set(
	(["mountains", "plateau"] as const).map((label) =>
		CLASSIFICATION.genesisTopographyLabels.indexOf(label),
	),
)

function homelandsOf(world: PeopledWorld): Homelands {
	const { provinces, cultures, heritages } = world
	const heritageOf = (p: number) =>
		heritages.assignment[cultures.assignment[p]] ?? -1
	const starts = Array.from(heritages.seeds, (culture, heritage) => {
		const home = cultures.seeds[culture]
		return heritageOf(home) === heritage ? home : -1
	})
	for (let p = 0; p < provinces.count; p++)
		if (starts[heritageOf(p)] === -1) starts[heritageOf(p)] = p
	const owner = new Int32Array(provinces.count).fill(-1)
	const homes = starts.map((start, heritage): number[] => {
		if (start < 0) return []
		owner[start] = heritage
		const home = [start]
		for (const p of home)
			for (
				let j = provinces.adjOffset[p];
				j < provinces.adjOffset[p + 1];
				j++
			) {
				const next = provinces.adjList[j]
				if (owner[next] >= 0 || heritageOf(next) !== heritage) continue
				owner[next] = heritage
				home.push(next)
			}
		return home
	})
	return { provinces: homes, owner }
}

function mainClimates({
	world,
	homelands,
}: HomelandsParams): HeritageGraph["climates"] {
	return homelands.provinces.map((home) => {
		const tally = new Map<StyleClimate, number>()
		for (const p of home) {
			const zone = world.pastaClimate[world.provinces.seeds[p]]
			const climate = STYLE_AFFINITY.climateOfZone(zone)
			tally.set(climate, (tally.get(climate) ?? 0) + 1)
		}
		return [...tally].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null
	})
}

function highlandOf({
	world,
	homelands,
}: HomelandsParams): HeritageGraph["highland"] {
	const isHigh = (p: number) =>
		HIGH_GROUND.has(world.topography[world.provinces.seeds[p]])
	return homelands.provinces.map(
		(home) => home.filter(isHigh).length / Math.max(1, home.length),
	)
}

const provinceVec = ({ world, province }: ProvinceVecParams): Vec3 =>
	VEC3.at({ xyz: world.mesh.r_xyz, cell: world.provinces.seeds[province] })

function centresOf({ world, homelands }: HomelandsParams): (Vec3 | null)[] {
	return homelands.provinces.map((home) => {
		if (!home.length) return null
		const sum: Vec3 = [0, 0, 0]
		for (const p of home) {
			const vec = provinceVec({ world, province: p })
			for (let axis = 0; axis < 3; axis++) sum[axis] += vec[axis]
		}
		return VEC3.unit(sum)
	})
}

function linkCost({
	a,
	b,
	centres,
	climates,
	radiusKm,
}: LinkCostParams): number {
	const from = centres[a]
	const to = centres[b]
	const [x, y] = [climates[a], climates[b]]
	if (!from || !to || !x || !y) return Number.POSITIVE_INFINITY
	const far = STYLE_AFFINITY.isNear({ a: x, b: y })
		? NEAR_CLIMATE_FACTOR
		: FAR_CLIMATE_FACTOR
	return VEC3.greatCircleKm({ a: from, b: to, radiusKm }) * (x === y ? 1 : far)
}

/** Shortest crossing between two homelands that share no border. */
function gapKm({ world, homelands, a, b }: GapParams): number {
	const [from, to] = [a, b].map((h) =>
		Float64Array.from(
			homelands.provinces[h].flatMap((province) =>
				provinceVec({ world, province }),
			),
		),
	)
	let best = -1
	for (let i = 0; i < from.length; i += 3)
		for (let j = 0; j < to.length; j += 3) {
			const near =
				from[i] * to[j] + from[i + 1] * to[j + 1] + from[i + 2] * to[j + 2]
			if (near > best) best = near
		}
	return world.params.planetRadiusKm * Math.acos(Math.min(1, best))
}

/** Mean difficulty of the terrain along each shared border, keyed `a * count + b` with a < b. */
function borderFactors({
	world,
	homelands,
}: HomelandsParams): Map<number, number> {
	const { provinces, heritages } = world
	const radiusKm = world.params.planetRadiusKm
	const { cost } = TRAVEL_COST.cultureEdges({
		provinces,
		r_xyz: world.mesh.r_xyz,
		radiusKm,
		topography: world.topography,
		vegetation: world.vegetation,
		coastal: world.coastal,
		riverVisible: world.rivers.visible,
	})
	const sums = new Map<number, { total: number; edges: number }>()
	for (let p = 0; p < provinces.count; p++) {
		const a = homelands.owner[p]
		if (a < 0) continue
		for (let j = provinces.adjOffset[p]; j < provinces.adjOffset[p + 1]; j++) {
			const q = provinces.adjList[j]
			const b = homelands.owner[q]
			if (b < 0 || a === b) continue
			const km = VEC3.greatCircleKm({
				a: provinceVec({ world, province: p }),
				b: provinceVec({ world, province: q }),
				radiusKm,
			})
			const key = Math.min(a, b) * heritages.count + Math.max(a, b)
			const sum = sums.get(key) ?? { total: 0, edges: 0 }
			sum.total += cost[j] / km
			sum.edges++
			sums.set(key, sum)
		}
	}
	return new Map(
		[...sums].map(([key, { total, edges }]) => [key, total / edges]),
	)
}

function build(world: PeopledWorld): HeritageGraph {
	const { count } = world.heritages
	const radiusKm = world.params.planetRadiusKm
	const homelands = homelandsOf(world)
	const climates = mainClimates({ world, homelands })
	const centres = centresOf({ world, homelands })
	const borders = borderFactors({ world, homelands })
	const links = Array.from(
		{ length: count },
		(): { to: number; cost: number }[] => [],
	)
	const connect = ({ a, b, cost }: HeritageLink) => {
		links[a].push({ to: b, cost })
		links[b].push({ to: a, cost })
	}
	const base = ({ a, b }: HeritagePair) =>
		linkCost({ a, b, centres, climates, radiusKm })
	for (const [key, factor] of borders) {
		const a = Math.floor(key / count)
		const b = key % count
		connect({ a, b, cost: base({ a, b }) * factor })
	}
	const searched = new Set(borders.keys())
	for (let a = 0; a < count; a++) {
		const from = centres[a]
		if (!from) continue
		const nearest = centres
			.map((to, b) => ({ b, near: to ? VEC3.dot({ a: from, b: to }) : -2 }))
			.filter(({ b, near }) => b !== a && near > -2)
			.sort((x, y) => y.near - x.near)
			.slice(0, GAP_NEIGHBOURS)
		for (const { b } of nearest) {
			const key = Math.min(a, b) * count + Math.max(a, b)
			if (searched.has(key)) continue
			searched.add(key)
			const km = gapKm({ world, homelands, a, b })
			if (km <= MAX_GAP_KM)
				connect({
					a,
					b,
					cost: base({ a, b }) * GAP_FACTOR * (1 + km / MAX_GAP_KM),
				})
		}
	}
	const adjOffset = new Int32Array(count + 1)
	for (let h = 0; h < count; h++)
		adjOffset[h + 1] = adjOffset[h] + links[h].length
	const flat = links.flat()
	return {
		count,
		climates,
		highland: highlandOf({ world, homelands }),
		adjOffset,
		adjList: Int32Array.from(flat, ({ to }) => to),
		cost: Float64Array.from(flat, ({ cost }) => cost),
	}
}

export const HERITAGE_GRAPH = { build }
