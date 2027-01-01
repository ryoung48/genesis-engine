import * as THREE from "three"
import { VEC3 } from "@/model/shared/math/vec3"
import type { Vec3 } from "@/model/shared/math/vec3/types"
import { DistanceHeap } from "@/model/shared/min-heap"
import { POLYLINE } from "@/model/shared/polyline"
import { SPANNER } from "@/model/shared/spanner"
import { TRANSPORT } from "@/model/society/infrastructure/transport"
import { uiParchment } from "@/ui/components/tokens"
import { PORT_ROUTES } from "@/ui/genesis/renderer/port-routes"
import { SPRAWL_GROUND } from "@/ui/genesis/renderer/settlement-sprawl/ground"
import type {
	ApartParams,
	Bridge,
	Link,
	NetworkParams,
	OpenParams,
	PaveParams,
	Paving,
	Road,
	RoadNetwork,
	RoadStretch,
	SmoothParams,
} from "@/ui/genesis/renderer/settlement-sprawl/roads/types"
import { SPRAWL_TILES } from "@/ui/genesis/renderer/settlement-sprawl/tiles"
import { TRADE_ROUTE_POSITIONS } from "@/ui/genesis/renderer/trade-route-positions"

const { house } = uiParchment.sprawl
/** Space between the points of a road, in radians. */
const PACE = 0.7 * house
/** Each town looks for roads to this many others, no farther than this much travel, in radians. */
const NEIGHBOURS = 7
const FARTHEST = 0.11
/** A direct road is only built where going round by others takes this much longer. */
const DETOUR = 1.45
/** What a climb, high ground and following a river bed cost, against flat ground. */
const CLIMB = 8
const HIGH = 1.5
const WATERSIDE = 1.7
/** A bridge carries a road over water up to this wide, in points of the road. */
const WIDEST_BRIDGE = 6
/** Points in one stretch of road. */
const STRETCH = 24
/** Roads that cross water this close together use one bridge. */
const SHARE = 4.5 * house

const apart = ({ from, to }: ApartParams) =>
	Math.hypot(from[0] - to[0], from[1] - to[1], from[2] - to[2])
const middle = ({ from, to }: Bridge) =>
	VEC3.unit([
		from.at[0] + to.at[0],
		from.at[1] + to.at[1],
		from.at[2] + to.at[2],
	])

/** Finds the land routes between each town and the towns around it, and keeps those that save a long way round. */
function link({ ground, towns }: NetworkParams): Road[] {
	const { mesh, isLand, elevation } = ground.world
	const { r_xyz, adjOffset, adjList } = mesh
	const wet = SPRAWL_GROUND.riverRegions(ground)
	const regionAt = SPRAWL_GROUND.regions(ground)
	const homes = towns.map(({ at }) => {
		const region = regionAt(at)
		if (isLand[region]) return region
		for (let i = adjOffset[region]; i < adjOffset[region + 1]; i++)
			if (isLand[adjList[i]]) return adjList[i]
		return region
	})
	const townOf = new Map(homes.map((region, town) => [region, town]))
	const cost = new Float64Array(mesh.numRegions)
	const seen = new Int32Array(mesh.numRegions)
	const before = new Int32Array(mesh.numRegions)
	const links = new Map<string, Link>()
	const edges: [number, number][] = []
	const key = (a: number, b: number) => `${Math.min(a, b)}:${Math.max(a, b)}`
	homes.forEach((home, town) => {
		const stamp = town + 1
		const heap = new DistanceHeap()
		const done = new Set<number>()
		cost[home] = 0
		seen[home] = stamp
		before[home] = -1
		heap.push(0, home)
		for (let found = 0; heap.size && found < NEIGHBOURS; ) {
			const reached = heap.key
			if (reached > FARTHEST) break
			const region = heap.pop()
			if (done.has(region)) continue
			done.add(region)
			const other = townOf.get(region)
			if (other !== undefined && other !== town) {
				found++
				if (!links.has(key(town, other))) {
					const regions: number[] = []
					for (let at = region; at >= 0; at = before[at]) regions.push(at)
					if (other > town) regions.reverse()
					links.set(key(town, other), { regions, length: reached })
					edges.push([Math.min(town, other), Math.max(town, other)])
				}
			}
			for (let i = adjOffset[region]; i < adjOffset[region + 1]; i++) {
				const next = adjList[i]
				if (!isLand[next]) continue
				const length = Math.hypot(
					r_xyz[3 * next] - r_xyz[3 * region],
					r_xyz[3 * next + 1] - r_xyz[3 * region + 1],
					r_xyz[3 * next + 2] - r_xyz[3 * region + 2],
				)
				const total =
					reached +
					length *
						(1 +
							CLIMB * Math.abs(elevation[next] - elevation[region]) +
							HIGH * Math.max(0, elevation[next])) *
						(wet.has(region) && wet.has(next) ? WATERSIDE : 1)
				if (seen[next] === stamp && total >= cost[next]) continue
				seen[next] = stamp
				cost[next] = total
				before[next] = region
				heap.push(total, next)
			}
		}
	})
	const kept = SPANNER.greedy({
		count: towns.length,
		edges,
		seed: [],
		stretch: DETOUR,
		length: ({ a, b }) => links.get(key(a, b))!.length,
	})
	const pointOf = (region: number): Vec3 => [
		r_xyz[3 * region],
		r_xyz[3 * region + 1],
		r_xyz[3 * region + 2],
	]
	const spacing = Math.sqrt((4 * Math.PI) / mesh.numRegions)
	return kept.map(([a, b], id) => ({
		id,
		points: smooth({
			points: [
				towns[a].at,
				...links.get(key(a, b))!.regions.slice(1, -1).map(pointOf),
				towns[b].at,
			],
			tolerance: spacing * 0.45,
		}),
		major:
			Math.min(towns[a].population, towns[b].population) >=
			uiParchment.settlement.cityFrom,
	}))
}

/** The world's own trade roads. */
function trade({ ground }: NetworkParams): Road[] {
	const { world, network } = ground
	if (!network) return []
	const routes = PORT_ROUTES.connect({ world, network })
	return TRADE_ROUTE_POSITIONS.corridors(routes.network)
		.filter(({ kind }) => kind !== TRANSPORT.ROUTE_SEA)
		.map(({ regions, kind }, id) => ({
			id,
			points: smooth({
				points: regions.map((region): Vec3 => {
					const [x, y, z] = routes.r_xyz.subarray(3 * region, 3 * region + 3)
					return [x, y, z]
				}),
				tolerance: 0,
			}),
			major: kind === TRANSPORT.ROUTE_LAND_MAJOR,
		}))
}

function smooth({ points, tolerance }: SmoothParams): Vec3[] {
	const corners = POLYLINE.simplify({
		points: points.map((point) => new THREE.Vector3(...point)),
		tolerance,
	})
	const curve = new THREE.CatmullRomCurve3(corners, false, "centripetal")
	const pieces = Math.max(1, Math.ceil(curve.getLength() / PACE))
	curve.arcLengthDivisions = pieces * 2
	curve.updateArcLengths()
	return Array.from({ length: pieces + 1 }, (_, k): Vec3 => {
		const { x, y, z } = curve.getPointAt(k / pieces).normalize()
		return [x, y, z]
	})
}

/** All the roads of a world: its trade roads, or on Earth, which has none, roads laid between neighbouring towns. */
function network(params: NetworkParams): RoadNetwork {
	const roads = params.ground.world.isEarthImport ? link(params) : trade(params)
	const stretches = new Map<string, RoadStretch[]>()
	for (const road of roads)
		for (let from = 0; from < road.points.length - 1; from += STRETCH) {
			const to = Math.min(road.points.length - 1, from + STRETCH)
			const tile = SPRAWL_TILES.keyOf(road.points[(from + to) >> 1])
			const list = stretches.get(tile) ?? []
			list.push({ road, from, to })
			stretches.set(tile, list)
		}
	const near: RoadNetwork["near"] = ({ at, reach }) => {
		const found = new Map<Road, [number, number]>()
		const wanted = reach + STRETCH * PACE
		for (const tile of SPRAWL_TILES.around({ at, reach: wanted }))
			for (const { road, from, to } of stretches.get(tile) ?? [])
				for (let k = from; k <= to; k++) {
					const [x, y, z] = road.points[k]
					if (Math.hypot(x - at[0], y - at[1], z - at[2]) > reach) continue
					const span = found.get(road) ?? [k, k]
					found.set(road, [Math.min(span[0], k), Math.max(span[1], k)])
				}
		return [...found].map(([{ id, points }, [first, last]]) => ({
			id,
			first,
			points: points.slice(first, last + 1),
		}))
	}
	return { roads, near, stretches }
}

/** Whether the piece of road after a point runs through open country. */
function open({ k, ends }: OpenParams): boolean {
	let last: PaveParams["ends"][number] | undefined
	let next: PaveParams["ends"][number] | undefined
	for (const end of ends) {
		if (end.along <= k && (!last || end.along >= last.along)) last = end
		if (end.along > k && (!next || end.along < next.along)) next = end
	}
	if (last) return last.out === 1
	return !next || next.out === -1
}

/** Lays one stretch of road: open pieces outside the towns, tied to their gates, with bridges over narrow water. */
function pave({
	stretch,
	ends,
	heightAt,
	covered,
	bridges,
}: PaveParams): Paving[] {
	const { road, from, to } = stretch
	const { points } = road
	const kind = road.major ? "highway" : "road"
	const heights = new Map<number, number | null>()
	const heightOf = (k: number) => {
		const known = heights.get(k)
		if (known !== undefined) return known
		const height = heightAt(points[k])
		heights.set(k, height)
		return height
	}
	const spot = (k: number) => ({ at: points[k], elevation: heightOf(k) ?? 0 })
	const pieces: Paving[] = []
	for (let k = from; k < to; k++) {
		const start = k * PACE
		for (const end of ends) {
			if (end.along !== k) continue
			pieces.push(
				end.out === 1
					? { kind, from: end.spot, to: spot(k), start: start - PACE }
					: { kind, from: spot(k), to: end.spot, start },
			)
		}
		if (!open({ k, ends }) || covered(points[k]) || covered(points[k + 1]))
			continue
		const ashore = heightOf(k) !== null
		if (ashore && heightOf(k + 1) !== null) {
			pieces.push({ kind, from: spot(k), to: spot(k + 1), start })
			continue
		}
		if (!ashore) continue
		for (let far = k + 2; far < points.length; far++) {
			if (far - k > WIDEST_BRIDGE || !open({ k: far - 1, ends })) break
			if (heightOf(far) === null) continue
			const ours = { from: spot(k), to: spot(far) }
			const shared = bridges.find(
				(bridge) => apart({ from: middle(bridge), to: middle(ours) }) < SHARE,
			)
			if (shared) {
				const ends = [shared.from, shared.to]
				if (
					apart({ from: shared.from.at, to: ours.from.at }) >
					apart({ from: shared.to.at, to: ours.from.at })
				)
					ends.reverse()
				pieces.push(
					{ kind, from: ours.from, to: ends[0], start },
					{ kind, from: ends[1], to: ours.to, start },
				)
			} else {
				bridges.push(ours)
				pieces.push({ kind: "bridge", ...ours, start })
			}
			break
		}
	}
	return pieces
}

export const SPRAWL_ROADS = { network, pave }
