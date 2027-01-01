import { VEC3 } from "@/model/shared/math/vec3"
import type { Vec3 } from "@/model/shared/math/vec3/types"
import { FARMING_LIVING } from "@/model/society/farming/living"
import { uiParchment } from "@/ui/components/tokens"
import type {
	BorderEdge,
	GreatWall,
	RouteParams,
	Stretch,
} from "@/ui/genesis/renderer/great-walls/route/types"

const EMPIRE_SHARE = 0.025
const MOST_WALLS = 2
const LENGTH = { least: 0.13, most: 0.48 }
const THREAT = { tribal: 1, herding: 0.8, wild: 0.55 }
const WORTH = { least: 0.45, around: 0.03 }
const SMOOTHING = 12
const HERD = FARMING_LIVING.codeOf({ mode: "herd" })

const between = ([from, to]: readonly [Vec3, Vec3]) =>
	Math.hypot(from[0] - to[0], from[1] - to[1], from[2] - to[2])

const middleOf = (points: readonly Vec3[]) =>
	VEC3.unit(
		points.reduce<Vec3>(
			(sum, [x, y, z]) => [sum[0] + x, sum[1] + y, sum[2] + z],
			[0, 0, 0],
		),
	)

function bordersOf({ world, realms }: RouteParams) {
	const { mesh, isLand, provinces, farming } = world
	const { r_xyz, adjOffset, adjList, numRegions } = mesh
	const { owner, tribal } = realms
	const realmOf = (region: number) =>
		owner[provinces!.regionProvince[region]] ?? -1
	const size = new Map<number, number>()
	let land = 0
	for (let region = 0; region < numRegions; region++) {
		if (!isLand[region]) continue
		land++
		const realm = realmOf(region)
		if (realm >= 0) size.set(realm, (size.get(realm) ?? 0) + 1)
	}
	const pointOf = (region: number): Vec3 => [
		r_xyz[3 * region],
		r_xyz[3 * region + 1],
		r_xyz[3 * region + 2],
	]
	const borders = new Map<number, BorderEdge[]>()
	for (let region = 0; region < numRegions; region++) {
		if (!isLand[region]) continue
		const realm = realmOf(region)
		if (tribal.has(realm) || (size.get(realm) ?? 0) < EMPIRE_SHARE * land)
			continue
		const around = adjList.subarray(adjOffset[region], adjOffset[region + 1])
		const corner = (i: number) => {
			const near = around[i % around.length]
			const last = around[(i + around.length - 1) % around.length]
			return {
				key: [region, near, last].sort((a, b) => a - b).join(),
				at: middleOf([pointOf(region), pointOf(near), pointOf(last)]),
			}
		}
		around.forEach((other, i) => {
			const theirs = isLand[other] ? realmOf(other) : realm
			if (theirs === realm) return
			const province = provinces!.regionProvince[other]
			let threat = 0
			if (tribal.has(theirs)) threat = THREAT.tribal
			else if (farming?.postMode[province] === HERD) threat = THREAT.herding
			else if (theirs < 0 && province >= 0 && !provinces!.desolate?.[province])
				threat = THREAT.wild
			const from = corner(i)
			const to = corner(i + 1)
			const edges = borders.get(realm) ?? []
			edges.push({
				ends: [from.key, to.key],
				from: from.at,
				to: to.at,
				length: between([from.at, to.at]),
				threat,
			})
			borders.set(realm, edges)
		})
	}
	return { borders, size, land }
}

function chainsOf(edges: readonly BorderEdge[]): BorderEdge[][] {
	const at = new Map<string, BorderEdge[]>()
	for (const edge of edges)
		for (const end of edge.ends) {
			const list = at.get(end) ?? []
			list.push(edge)
			at.set(end, list)
		}
	const used = new Set<BorderEdge>()
	const chains: BorderEdge[][] = []
	function walk(start: string) {
		const chain: BorderEdge[] = []
		let end = start
		for (;;) {
			const edge = at.get(end)!.find((other) => !used.has(other))
			if (!edge) break
			used.add(edge)
			const forward = edge.ends[0] === end
			chain.push(
				forward
					? edge
					: {
							...edge,
							ends: [edge.ends[1], edge.ends[0]],
							from: edge.to,
							to: edge.from,
						},
			)
			end = forward ? edge.ends[1] : edge.ends[0]
		}
		if (chain.length) chains.push(chain)
	}
	// Open borders from their ends first, and then those that close on themselves.
	for (const [end, list] of at) if (list.length === 1) walk(end)
	for (const end of at.keys()) walk(end)
	return chains
}

function stretchOf(chain: readonly BorderEdge[]): Stretch | null {
	const along: number[] = [0]
	const feared: number[] = [0]
	for (const { length, threat } of chain) {
		along.push(along.at(-1)! + length)
		feared.push(feared.at(-1)! + length * threat)
	}
	const held: boolean[] = []
	let from = 0
	let to = 0
	chain.forEach((_, i) => {
		const middle = (along[i] + along[i + 1]) / 2
		while (along[from + 1] < middle - WORTH.around) from++
		while (to < chain.length && along[to] < middle + WORTH.around) to++
		held.push(
			(feared[to] - feared[from]) / (along[to] - along[from]) >= WORTH.least,
		)
	})
	let best: Stretch | null = null
	for (let start = 0, end = 0; start < chain.length; start++) {
		if (!held[start]) continue
		end = Math.max(end, start)
		while (
			end < chain.length &&
			held[end] &&
			along[end + 1] - along[start] <= LENGTH.most
		)
			end++
		const worth = feared[end] - feared[start]
		if (along[end] - along[start] >= LENGTH.least && worth > (best?.worth ?? 0))
			best = { edges: chain.slice(start, end), worth }
	}
	return best
}

function lineOf({ edges }: Stretch): Vec3[] {
	let line = [edges[0].from, ...edges.map(({ to }) => to)]
	for (let pass = 0; pass < SMOOTHING; pass++)
		line = line.map((point, i) =>
			i === 0 || i === line.length - 1
				? point
				: middleOf([line[i - 1], point, point, line[i + 1]]),
		)
	const step = uiParchment.sprawl.house
	const points: Vec3[] = [line[0]]
	let carried = 0
	for (let i = 1; i < line.length; i++) {
		const [from, to] = [line[i - 1], line[i]]
		const length = between([from, to])
		for (let at = step - carried; at <= length; at += step) {
			const share = at / length
			points.push(
				VEC3.unit([
					from[0] + share * (to[0] - from[0]),
					from[1] + share * (to[1] - from[1]),
					from[2] + share * (to[2] - from[2]),
				]),
			)
		}
		carried = (carried + length) % step
	}
	return points
}

function plan(params: RouteParams): GreatWall[] {
	if (!params.world.provinces) return []
	const { borders, size, land } = bordersOf(params)
	const found: { realm: number; stretch: Stretch; rank: number }[] = []
	for (const [realm, edges] of borders) {
		let best: Stretch | null = null
		for (const chain of chainsOf(edges)) {
			const stretch = stretchOf(chain)
			if (stretch && stretch.worth > (best?.worth ?? 0)) best = stretch
		}
		if (best)
			found.push({
				realm,
				stretch: best,
				rank: best.worth * Math.sqrt(size.get(realm)! / land),
			})
	}
	return found
		.sort((a, b) => b.rank - a.rank || a.realm - b.realm)
		.slice(0, MOST_WALLS)
		.map(({ realm, stretch }) => ({
			realm,
			points: lineOf(stretch),
			seed: realm,
		}))
}

export const GREAT_WALL_ROUTE = { plan }
