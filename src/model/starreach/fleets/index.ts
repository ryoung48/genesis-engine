import { FLEET_SHARE } from "@/model/starreach/diplomacy/federations/fleet/share"
import { GRAPH } from "@/model/shared/graph"
import { PREREQUISITES } from "@/model/starreach/colonies/prerequisites"
import { SHIPS } from "@/model/starreach/fleets/ships"
import { TRAVEL } from "@/model/starreach/fleets/travel"
import type { Mover, Point } from "@/model/starreach/fleets/travel/types"
import type {
	ApproachParams,
	AvoidParams,
	BestLeg,
	BestParams,
	ClosedForParams,
	DayParams,
	Fleet,
	FleetRef,
	FleetRouteParams,
	FindParams,
	FocusPointParams,
	OfRoleParams,
	OrderParams,
	PathFromParams,
	RoutePath,
	RouteParams,
	RouteStep,
	SpawnParams,
	StartParams,
	SpeedRouteParams,
	StopRuleParams,
	TransitRules,
} from "@/model/starreach/fleets/types"
import { MODIFIERS } from "@/model/starreach/modifiers"
import { TABLES } from "@/model/starreach/tables"

const NO_PIN = -1
const NO_FOCUS = -2
const STAR_FOCUS = -1
const UNBOUNDED_HOPS = Number.MAX_SAFE_INTEGER
const MOVEMENT = TRAVEL.MOVEMENT
const DRIVES = TABLES.ships().drives
const HYPERDRIVES = DRIVES.filter((row) => row.id.startsWith("hyper-drive")).sort((a, b) => a.windup - b.windup)
const JUMP_DRIVE = DRIVES.find((row) => row.id === "jump-drive-1")!
let transit: TransitRules = { closed: [], avoided: [], stops: [] }

function best({ state, from, mover, dist, memo, previous, node }: BestParams): BestLeg {
	const key = previous * state.galaxy.systemCount + node
	const known = memo.get(key)
	if (known !== undefined) return known
	let leg: BestLeg
	if (previous === from) {
		leg = { days: TRAVEL.leg({ state, system: from, mover, from: mover.start, next: node }).total, previous: -1 }
	} else {
		const { laneAdjOffset, laneAdjList } = state.galaxy
		leg = { days: Number.POSITIVE_INFINITY, previous: -1 }
		for (let i = laneAdjOffset[previous]!; i < laneAdjOffset[previous + 1]!; i++) {
			const before = laneAdjList[i]!
			if (dist[before] !== dist[previous]! - 1) continue
			const days = best({ state, from, mover, dist, memo, previous: before, node: previous }).days + TRAVEL.leg({ state, system: previous, mover, from: TRAVEL.entry({ state, system: previous, previous: before }), next: node }).total
			if (days < leg.days) leg = { days, previous: before }
		}
	}
	memo.set(key, leg)
	return leg
}

function setTransit(rules: TransitRules): void {
	transit = { closed: [...rules.closed], avoided: [...rules.avoided], stops: [...rules.stops] }
}

function stopsAt({ state, fleet, system }: StopRuleParams): boolean {
	return transit.stops.some((rule) => rule({ state, fleet, system }))
}

function pinned({ state, fleet }: FleetRef): boolean {
	return fleet.pin !== NO_PIN && stopsAt({ state, fleet, system: fleet.system })
}

function closedFor({ state, empire, origin, rules, stops }: ClosedForParams): ReadonlySet<number> {
	const closed = new Set<number>()
	if (rules.length === 0) return closed
	for (let system = 0; system < state.galaxy.systemCount; system++) {
		if (system !== origin && !stops.includes(system) && rules.some((rule) => rule({ state, empire, system }))) closed.add(system)
	}
	return closed
}

function routeAvoiding({ state, from, to, mover, closed }: AvoidParams): RoutePath | null {
	if (from === to) return { path: [from], days: 0 }
	const graph = GRAPH.without({ graph: { adjOffset: state.galaxy.laneAdjOffset, adjList: state.galaxy.laneAdjList }, closed })
	const { dist } = GRAPH.bfs({ graph, sources: [from], maxHops: UNBOUNDED_HOPS })
	if (dist[to] === -1) return null
	const memo = new Map<number, BestLeg>()
	const { laneAdjOffset, laneAdjList } = state.galaxy
	let last: BestLeg = { days: Number.POSITIVE_INFINITY, previous: -1 }
	let tail = -1
	for (let i = laneAdjOffset[to]!; i < laneAdjOffset[to + 1]!; i++) {
		const previous = laneAdjList[i]!
		if (dist[previous] !== dist[to]! - 1) continue
		const leg = best({ state, from, mover, dist, memo, previous, node: to })
		if (leg.days < last.days) {
			last = leg
			tail = previous
		}
	}
	const path = [to]
	let node = to
	let previous = tail
	while (previous !== -1) {
		path.push(previous)
		const leg = memo.get(previous * state.galaxy.systemCount + node)!
		node = previous
		previous = leg.previous
	}
	return { path: path.reverse(), days: last.days }
}

function route(params: RouteParams): RoutePath | null {
	return routeAvoiding({ ...params, closed: new Set() })
}

function genericMover({ speed }: Pick<SpeedRouteParams, "speed">): Mover {
	return { speed, windup: MOVEMENT.hyperlaneWindupDays, interstellar: 1, start: TRAVEL.STAR }
}

function travelDays({ state, from, to, speed }: SpeedRouteParams): number {
	return route({ state, from, to, mover: genericMover({ speed }) })?.days ?? -1
}

function find({ state, id }: FindParams): Fleet | undefined {
	const { fleets } = state.fleets
	let low = 0
	let high = fleets.length - 1
	while (low <= high) {
		const mid = (low + high) >> 1
		const fleet = fleets[mid]!
		if (fleet.id === id) return fleet
		if (fleet.id < id) low = mid + 1
		else high = mid - 1
	}
	return undefined
}

function remove({ state, fleet }: FleetRef): void {
	const { fleets } = state.fleets
	fleets.splice(fleets.indexOf(fleet), 1)
}

function ofRole({ state, empire, role }: OfRoleParams): Fleet[] {
	return state.fleets.fleets.filter((fleet) => fleet.empire === empire && fleet.role === role)
}

function spawn({ state, empire, system, role, ships }: SpawnParams): Fleet {
	const fleet: Fleet = {
		id: state.fleets.nextFleet,
		empire,
		role,
		system,
		route: [],
		travelLeft: 0,
		holding: false,
		surveyProgress: 0,
		at: TRAVEL.dock(),
		inbound: 0,
		focus: NO_FOCUS,
		flight: null,
		leg: { total: 0, lane: 0, crossing: 0 },
		pin: NO_PIN,
		jump: { target: -1, windup: 0, cooldown: 0 },
		ships,
	}
	state.fleets.nextFleet += 1
	state.fleets.fleets.push(fleet)
	return fleet
}

function speedOf({ state, fleet }: FleetRef): number {
	let slowest = Number.POSITIVE_INFINITY
	for (const ship of fleet.ships) slowest = Math.min(slowest, SHIPS.speed({ state, empire: fleet.empire, ship, fleet: fleet.id }) * (1 + FLEET_SHARE.territorySpeed({ state, ship, system: fleet.system }))) // M51f ship_federation_territory_speed_mult
	return slowest
}

function modifiersOf({ state, fleet }: FleetRef) {
	return MODIFIERS.remember({
		key: `fleet-merged:${fleet.id}`,
		compute: () => MODIFIERS.merge({ sets: [MODIFIERS.of({ state, scope: { kind: "empire", empire: fleet.empire } }), MODIFIERS.of({ state, scope: { kind: "fleet", fleet: fleet.id } })] }),
	})
}

function driveWindup({ state, fleet }: FleetRef): number {
	let worst = Number.NEGATIVE_INFINITY
	for (const ship of fleet.ships) {
		const design = ship.design >= 0 ? state.designs[fleet.empire]!.designs[ship.design]! : undefined
		const drive = design?.stats.jump === true ? (DRIVES.find((row) => row.id === design.ftl) ?? JUMP_DRIVE) : HYPERDRIVES.find((row) => PREREQUISITES.met({ state, empire: fleet.empire, techs: row.prerequisites }))
		worst = Math.max(worst, drive?.windup ?? 0)
	}
	return worst === Number.NEGATIVE_INFINITY ? 0 : worst
}

function moverOf({ state, fleet }: FleetRef): Mover {
	const mods = modifiersOf({ state, fleet })
	return {
		speed: speedOf({ state, fleet }),
		windup: MOVEMENT.hyperlaneWindupDays * Math.max(0, 1 + (mods["ship-windup"] ?? 0) + driveWindup({ state, fleet })),
		interstellar: Math.max(0.1, 1 + (mods["ship-interstellar-speed"] ?? 0)),
		start: fleet.at,
	}
}

function startOf({ state, fleet, from }: StartParams): Point {
	if (from === fleet.system) return fleet.at
	return TRAVEL.entry({ state, system: from, previous: fleet.system })
}

function etaDays({ state, fleet, to }: FleetRouteParams): number {
	const committed = fleet.travelLeft > 0
	const from = committed ? fleet.route[0]!.system : fleet.system
	const mover = { ...moverOf({ state, fleet }), start: startOf({ state, fleet, from }) }
	const path = route({ state, from, to, mover })
	if (path === null) return -1
	return (committed ? fleet.travelLeft : 0) + path.days
}

function pathFrom({ state, fleet, from, to, mover, closed }: PathFromParams): number[] | null {
	const pinnedHere = from === fleet.system && fleet.travelLeft === 0 && pinned({ state, fleet })
	if (!pinnedHere) return routeAvoiding({ state, from, to, mover, closed })?.path ?? null
	if (to === fleet.pin) return [from, fleet.pin]
	const onward = routeAvoiding({ state, from: fleet.pin, to, mover: { ...mover, start: TRAVEL.entry({ state, system: fleet.pin, previous: from }) }, closed })
	return onward === null ? null : [from, ...onward.path]
}

function plan({ state, fleet, stops }: OrderParams): RouteStep[] | null {
	const base = moverOf({ state, fleet })
	const committed = fleet.travelLeft > 0
	let current = committed ? fleet.route[0]!.system : fleet.system
	let mover = { ...base, start: startOf({ state, fleet, from: current }) }
	const hard = closedFor({ state, empire: fleet.empire, origin: current, rules: transit.closed, stops: [] })
	const avoided = closedFor({ state, empire: fleet.empire, origin: current, rules: transit.avoided, stops })
	const careful = avoided.size === 0 ? hard : new Set([...hard, ...avoided])
	const steps: RouteStep[] = committed ? [{ system: current, stop: false }] : []
	for (const stop of stops) {
		if (stop !== current) {
			const path = pathFrom({ state, fleet, from: current, to: stop, mover, closed: careful }) ?? (careful === hard ? null : pathFrom({ state, fleet, from: current, to: stop, mover, closed: hard }))
			if (path === null) return null
			for (const system of path.slice(1)) {
				steps.push({ system, stop: false })
				if (!stopsAt({ state, fleet, system })) continue
				steps[steps.length - 1]!.stop = true
				return steps
			}
			mover = { ...mover, start: TRAVEL.entry({ state, system: stop, previous: path[path.length - 2]! }) }
			current = stop
		}
		const last = steps[steps.length - 1]
		if (last !== undefined) last.stop = true
	}
	return steps
}

function startLeg({ state, fleet }: FleetRef): void {
	fleet.inbound = 0
	fleet.focus = NO_FOCUS
	fleet.leg = TRAVEL.leg({ state, system: fleet.system, mover: moverOf({ state, fleet }), from: fleet.at, next: fleet.route[0]!.system })
	fleet.travelLeft = fleet.leg.total
	const to = TRAVEL.edge({ state, system: fleet.system, toward: fleet.route[0]!.system })
	fleet.flight = fleet.leg.crossing > 0 ? { from: fleet.at, to, days: fleet.leg.crossing, progress: 0 } : null
}

function order({ state, fleet, stops }: OrderParams): void {
	const steps = plan({ state, fleet, stops })!
	if (fleet.pin !== NO_PIN && !pinned({ state, fleet })) fleet.pin = NO_PIN
	const keepsHold = fleet.travelLeft === 0 && stops[0] === fleet.system
	if (!keepsHold) {
		fleet.holding = false
		fleet.surveyProgress = 0
		fleet.focus = NO_FOCUS
	}
	fleet.route = steps
	if (fleet.travelLeft === 0 && !fleet.holding && steps.length > 0) startLeg({ state, fleet })
}

function focusPoint({ state, focus }: FocusPointParams): Point {
	return focus === STAR_FOCUS ? TRAVEL.STAR : TRAVEL.bodyPoint({ state, body: focus })
}

function approach({ state, fleet, focus }: ApproachParams): void {
	const target = focusPoint({ state, focus })
	const mover = moverOf({ state, fleet })
	fleet.inbound = Math.ceil(TRAVEL.crossingDays({ state, system: fleet.system, mover, from: fleet.at, to: target }))
	fleet.flight = fleet.inbound > 0 ? { from: fleet.at, to: target, days: fleet.inbound, progress: 0 } : null
	if (!fleet.flight) fleet.at = target
	fleet.focus = focus
}

function settled({ fleet }: Pick<FleetRef, "fleet">): boolean {
	return fleet.inbound === 0
}

function move(fleet: Fleet): void {
	const flight = fleet.flight
	if (!flight) return
	const { from, to, days } = flight
	const elapsed = fleet.travelLeft > 0 ? fleet.leg.total - fleet.travelLeft : days - fleet.inbound
	if (elapsed >= days) {
		fleet.at = to
		fleet.flight = null
		return
	}
	flight.progress = elapsed / days
	fleet.at = {
		x: from.x + (to.x - from.x) * flight.progress,
		y: from.y + (to.y - from.y) * flight.progress,
	}
}

function advance({ state, fleet }: FleetRef): void {
	if (fleet.inbound > 0) {
		fleet.inbound -= 1
		move(fleet)
	}
	if (fleet.holding || fleet.jump.windup > 0) return
	if (fleet.travelLeft === 0) {
		if (fleet.route.length > 0) startLeg({ state, fleet })
		return
	}
	fleet.travelLeft -= 1
	move(fleet)
	if (fleet.travelLeft > 0) return
	const step = fleet.route.shift()!
	const previous = fleet.system
	fleet.system = step.system
	fleet.flight = null
	fleet.at = TRAVEL.entry({ state, system: step.system, previous })
	fleet.inbound = 0
	fleet.focus = NO_FOCUS
	fleet.pin = NO_PIN
	if (stopsAt({ state, fleet, system: step.system })) {
		fleet.pin = previous
		fleet.route = []
		fleet.holding = true
		return
	}
	if (step.stop) {
		fleet.holding = true
		return
	}
	if (fleet.route.length > 0) startLeg({ state, fleet })
}

function day({ state }: DayParams): void {
	for (const fleet of state.fleets.fleets) advance({ state, fleet })
}

function arrived({ fleet, system }: { fleet: Fleet; system: number }): boolean {
	return fleet.system === system && fleet.route.length === 0 && fleet.travelLeft === 0
}

export const FLEETS = {
	NO_FOCUS,
	STAR_FOCUS,
	route,
	travelDays,
	etaDays,
	find,
	remove,
	ofRole,
	spawn,
	speedOf,
	moverOf,
	modifiersOf,
	approach,
	settled,
	NO_PIN,
	setTransit,
	stopsAt,
	pinned,
	plan,
	order,
	day,
	arrived,
}
