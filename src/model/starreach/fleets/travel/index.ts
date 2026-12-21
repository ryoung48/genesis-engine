import { ACTOR_LANES } from "@/model/starreach/actors/lanes"
import type {
	BodyRef,
	CrossParams,
	DistanceParams,
	EdgeParams,
	EntryParams,
	LaneParams,
	LaneTimeParams,
	LegParams,
	LegTimes,
	Point,
	SystemRef,
} from "@/model/starreach/fleets/travel/types"
import { TABLES } from "@/model/starreach/tables"

const MOVEMENT = TABLES.ships().movement[0]
const SYSTEM_MARGIN = 30
const EDGE_FACTOR = 1.05
const STAR: Point = { x: 0, y: 0 }
const RAD_PER_DEGREE = Math.PI / 180
const STAR_SPEED_FACTORS = new Map<string, number>(
	TABLES.starClasses()
		.classes.map((row) => [row.id, 1 + (TABLES.sumModifiers(row.modifiers)["ship-speed"] ?? 0)] as const)
		.filter(([, factor]) => factor !== 1),
)

function distance({ from, to }: DistanceParams): number {
	return Math.hypot(from.x - to.x, from.y - to.y)
}

function bodyPoint({ state, body }: BodyRef): Point {
	const { orbit, angle, parent } = state.worlds.bodies
	const own = { x: orbit[body]! * Math.cos(angle[body]! * RAD_PER_DEGREE), y: orbit[body]! * Math.sin(angle[body]! * RAD_PER_DEGREE) }
	if (parent[body]! < 0) return own
	const host = bodyPoint({ state, body: parent[body]! })
	return { x: host.x + own.x, y: host.y + own.y }
}

function extent({ state, system }: SystemRef): number {
	const { systems, bodies } = state.worlds
	let farthest = 0
	const first = systems.firstBody[system]!
	const last = first + systems.bodyCount[system]!
	const reach = (body: number): void => {
		const parent = bodies.parent[body]!
		farthest = Math.max(farthest, bodies.orbit[body]! + (parent < 0 ? 0 : bodies.orbit[parent]!))
	}
	for (let body = first; body < last; body++) reach(body)
	for (const body of systems.madeBodies[String(system)] ?? []) reach(body)
	for (const belt of systems.belts[system] ?? []) farthest = Math.max(farthest, belt.radius)
	return farthest
}

function radius({ state, system }: SystemRef): number {
	return EDGE_FACTOR * (extent({ state, system }) + SYSTEM_MARGIN)
}

function edge({ state, system, toward }: EdgeParams): Point {
	if (ACTOR_LANES.kindOf({ state, a: system, b: toward }) === "relay") return dock()
	const { positions } = state.galaxy
	const dx = positions[toward * 2]! - positions[system * 2]!
	const dy = positions[toward * 2 + 1]! - positions[system * 2 + 1]!
	const length = Math.hypot(dx, dy)
	const reach = radius({ state, system })
	if (length === 0) return { x: reach, y: 0 }
	return { x: (dx / length) * reach, y: (dy / length) * reach }
}

function entry({ state, system, previous }: EntryParams): Point {
	return previous < 0 ? dock() : edge({ state, system, toward: previous })
}

function dock(): Point {
	return { x: MOVEMENT.starbaseOrbitDistance, y: 0 }
}

function starFactor({ state, system }: SystemRef): number {
	return STAR_SPEED_FACTORS.get(state.worlds.systems.starClass[system]!) ?? 1
}

function crossingDays({ state, system, mover, from, to }: CrossParams): number {
	const length = distance({ from, to })
	if (length === 0) return 0
	return length / (mover.speed * MOVEMENT.speedScale * starFactor({ state, system }))
}

function laneLength({ state, from, to }: LaneParams): number {
	if (ACTOR_LANES.isBypass({ state, a: from, b: to })) return 0
	const { positions } = state.galaxy
	return Math.hypot(positions[from * 2]! - positions[to * 2]!, positions[from * 2 + 1]! - positions[to * 2 + 1]!)
}

function laneDays({ state, from, to, mover }: LaneTimeParams): number {
	return laneLength({ state, from, to }) / (MOVEMENT.laneUnitsPerDay * mover.interstellar) + MOVEMENT.hyperlaneWinddownDays
}

function leg({ state, system, mover, from, next }: LegParams): LegTimes {
	const crossing = crossingDays({ state, system, mover, from, to: edge({ state, system, toward: next }) })
	const lane = laneDays({ state, from: system, to: next, mover })
	const bypass = ACTOR_LANES.kindOf({ state, a: system, b: next })
	const windup = bypass === undefined ? mover.windup : MOVEMENT.bypassWindupDays[bypass]
	return { crossing, total: Math.max(1, Math.ceil(crossing + windup + lane)), lane }
}

export const TRAVEL = { STAR, MOVEMENT, distance, extent, radius, starFactor, bodyPoint, edge, entry, dock, crossingDays, laneDays, leg }
