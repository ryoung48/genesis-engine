import * as THREE from "three"
import { HASH } from "@/model/shared/random/hash"
import { TRANSPORT } from "@/model/society/infrastructure/transport"
import { uiParchment } from "@/ui/components/tokens"
import { COAST_WAVES } from "@/ui/genesis/renderer/coast-waves"
import {
	createMapProjection,
	MAP_UNITS_PER_RADIAN,
} from "@/ui/genesis/renderer/map-projection"
import type {
	Berth,
	PlaceShipsParams,
	Ship,
	Sighting,
	SnapParams,
} from "@/ui/genesis/renderer/merchant-ships/placement/types"
import { SPRAWL_GROUND } from "@/ui/genesis/renderer/settlement-sprawl/ground"

const { farPx, house, apartPx } = uiParchment.merchantShips
const HOUSE = uiParchment.sprawl.house
const SEED = 53
/** Room where no coast is anywhere near, in radians. */
const OPEN_SEA = 1
/** Distances between ships, in radians, from those on a view of the whole world to those on the closest. */
const WIDEST = 1.2
const CLOSEST = 0.004
const STEP = Math.SQRT1_2
/** Distance between the places along a route where a ship may be, in radians. */
const BERTH_STEP = 0.006
/** Open water that a ship needs on every side, against its width. */
const BERTH_ROOM = 0.62

/** Width of a ship in radians, where one pixel is this many. */
const widthAt = (pixel: number): number =>
	Math.hypot(farPx * pixel, house * HOUSE)

/** Ships waiting at even steps along each leg of the sea routes, each from a port at either end of a route that sails it. */
function berths({ world, styles }: PlaceShipsParams): Berth[] {
	const { r_xyz } = world.mesh
	const best = new Map<string, Berth>()
	const from = new THREE.Vector3()
	const to = new THREE.Vector3()
	TRANSPORT.forEachRoute({
		routes: world.routes,
		callback: ({ fromProvince, toProvince, kind, pathRegions, index }) => {
			if (kind !== TRANSPORT.ROUTE_SEA) return
			for (let leg = 1; leg < pathRegions.length; leg++) {
				// Routes that share a leg may sail it in either direction.
				const [a, b] = [pathRegions[leg - 1], pathRegions[leg]].sort(
					(one, other) => one - other,
				)
				from.fromArray(r_xyz, 3 * a)
				to.fromArray(r_xyz, 3 * b)
				const steps = Math.ceil(from.distanceTo(to) / BERTH_STEP)
				for (let step = 0; step < steps; step++) {
					const roll = (salt: number) =>
						HASH.unit({
							seed: SEED + index,
							channel: a + Math.imul(b, 7919),
							salt: 3 * step + salt,
						})
					const rank = roll(0)
					const key = `${a}:${b}:${step}`
					if (rank >= (best.get(key)?.rank ?? 1)) continue
					const home = roll(1) < 0.5 ? fromProvince : toProvince
					best.set(key, {
						unit: from
							.clone()
							.lerp(to, (step + 0.5) / steps)
							.normalize(),
						rank,
						style: styles[home] ?? "gabled",
						back: roll(2) < 0.5,
					})
				}
			}
		},
	})
	return [...best.values()].sort((a, b) => a.rank - b.rank)
}

/** The nearest spot on the routes as they are drawn, which cut the corners of the real ones. Runs for every ship and line, so it makes no objects. */
function snap({ point, lanes }: SnapParams): THREE.Vector3 {
	const result = new THREE.Vector3()
	let least = Number.POSITIVE_INFINITY
	for (let i = 0; i < lanes.length; i += 6) {
		const alongX = lanes[i + 3] - lanes[i]
		const alongY = lanes[i + 4] - lanes[i + 1]
		const alongZ = lanes[i + 5] - lanes[i + 2]
		const offX = point.x - lanes[i]
		const offY = point.y - lanes[i + 1]
		const offZ = point.z - lanes[i + 2]
		const length = alongX * alongX + alongY * alongY + alongZ * alongZ
		const dot = offX * alongX + offY * alongY + offZ * alongZ
		const share = length ? Math.min(1, Math.max(0, dot / length)) : 0
		const x = offX - share * alongX
		const y = offY - share * alongY
		const z = offZ - share * alongZ
		const away = x * x + y * y + z * z
		if (away >= least) continue
		least = away
		result.set(point.x - x, point.y - y, point.z - z)
	}
	return result
}

/** Puts each ship on its route as the view draws it, and measures the open water there. */
function sightings(params: PlaceShipsParams): Sighting[] {
	const { world, view, lanes } = params
	const { t_xyz, adjOffset, adjList } = world.mesh
	const projection =
		view.kind === "map"
			? createMapProjection(view.centerLongitudeDeg, view.projectionLatitudeDeg)
			: null
	const toWorld = projection?.worldRotation()
	const regionAt = SPRAWL_GROUND.regions({ world, rivers: null, network: null })
	const { nearest } = COAST_WAVES.shoreDistances(world)
	const coast = new THREE.Vector3()
	const roomAt = (spot: THREE.Vector3) => {
		const under = regionAt(spot.toArray())
		if (world.isLand[under]) return 0
		const around = [
			under,
			...adjList.subarray(adjOffset[under], adjOffset[under + 1]),
		]
		const coasts = around.map((region) => nearest[region]).filter((t) => t >= 0)
		return Math.min(
			OPEN_SEA,
			...coasts.map((t) => spot.distanceTo(coast.fromArray(t_xyz, 3 * t))),
		)
	}
	return berths(params).map(({ unit: berth, style, back }) => {
		if (projection) {
			const { lon, lat } = projection.projectCartesian(...berth.toArray())
			berth.set(...projection.projectRadians(lon, lat))
		}
		const at = snap({ point: berth, lanes })
		const spot = at.clone().normalize()
		if (toWorld) {
			const lon = at.x / MAP_UNITS_PER_RADIAN
			const lat = at.y / MAP_UNITS_PER_RADIAN
			spot
				.set(
					Math.cos(lat) * Math.cos(lon),
					Math.cos(lat) * Math.sin(lon),
					Math.sin(lat),
				)
				.applyMatrix3(toWorld)
		}
		return { at, unit: spot.toArray(), style, back, room: roomAt(spot) }
	})
}

/** Spreads ships ever closer together, so that each view can show those that its scale has room for. */
function place(params: PlaceShipsParams): Ship[] {
	if (!params.lanes.length) return []
	const waiting = new Set(sightings(params))
	const nearest = new Map([...waiting].map((ship) => [ship, 4]))
	const ships: Ship[] = []
	for (let apart = WIDEST; apart > CLOSEST; apart *= STEP) {
		const room = BERTH_ROOM * widthAt(apart / apartPx)
		for (const ship of waiting) {
			if (ship.room < room || nearest.get(ship)! < apart) continue
			waiting.delete(ship)
			ships.push({ at: ship.at, style: ship.style, back: ship.back, apart })
			for (const other of waiting) {
				const away = Math.hypot(
					ship.unit[0] - other.unit[0],
					ship.unit[1] - other.unit[1],
					ship.unit[2] - other.unit[2],
				)
				if (away < CLOSEST) waiting.delete(other)
				else if (away < nearest.get(other)!) nearest.set(other, away)
			}
		}
	}
	return ships
}

export const SHIP_PLACEMENT = { place, widthAt }
