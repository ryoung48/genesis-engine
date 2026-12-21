import type { NoncombatKind, Ship } from "@/model/starreach/fleets/ships/types"
import type { LegTimes, Mover, Point } from "@/model/starreach/fleets/travel/types"
import type { Yard } from "@/model/starreach/fleets/yards/types"
import type { GameState } from "@/model/starreach/state/types"

export type FleetRole = "military" | NoncombatKind

export type RouteStep = {
	system: number
	stop: boolean
}

export type JumpState = {
	target: number
	windup: number
	cooldown: number
}

export type Fleet = {
	id: number
	empire: number
	role: FleetRole
	system: number
	route: RouteStep[]
	travelLeft: number
	holding: boolean
	surveyProgress: number
	at: Point
	flight: { from: Point; to: Point; days: number; progress: number } | null
	inbound: number
	focus: number
	leg: LegTimes
	pin: number
	jump: JumpState
	ships: Ship[]
}

export type FleetsState = {
	nextFleet: number
	nextShip: number
	fleets: Fleet[]
	yards: Yard[]
}

export type MoveFleetCommand = {
	kind: "move-fleet"
	empire: number
	fleet: number
	stops: number[]
}

export type MergeFleetCommand = {
	kind: "merge-fleet"
	empire: number
	into: number
	from: number
}

export type SplitFleetCommand = {
	kind: "split-fleet"
	empire: number
	fleet: number
	ships: number[]
}

export type FleetCommand = MoveFleetCommand | MergeFleetCommand | SplitFleetCommand

export type FleetRejection =
	| "invalid-empire"
	| "unknown-fleet"
	| "not-owner"
	| "no-stops"
	| "unknown-system"
	| "unreachable"
	| "same-fleet"
	| "not-military"
	| "in-transit"
	| "different-systems"
	| "unknown-ship"
	| "empty-split"
	| "over-command-limit"
	| "jumping"

export type FleetResult = { accepted: true } | { accepted: false; reason: FleetRejection }

export type DayParams = {
	state: GameState
}

export type RouteParams = {
	state: GameState
	from: number
	to: number
	mover: Mover
}

export type SpeedRouteParams = {
	state: GameState
	from: number
	to: number
	speed: number
}

export type FleetRouteParams = {
	state: GameState
	fleet: Fleet
	to: number
}

export type ApproachParams = {
	state: GameState
	fleet: Fleet
	focus: number
}

export type FocusPointParams = {
	state: GameState
	focus: number
}

export type RoutePath = {
	path: number[]
	days: number
}

export type FleetRef = {
	state: GameState
	fleet: Fleet
}

export type FindParams = {
	state: GameState
	id: number
}

export type OfRoleParams = {
	state: GameState
	empire: number
	role: FleetRole
}

export type SpawnParams = {
	state: GameState
	empire: number
	system: number
	role: FleetRole
	ships: Ship[]
}

export type OrderParams = {
	state: GameState
	fleet: Fleet
	stops: readonly number[]
}

export type BestParams = {
	state: GameState
	from: number
	mover: Mover
	dist: Int32Array
	memo: Map<number, BestLeg>
	previous: number
	node: number
}

export type BestLeg = {
	days: number
	previous: number
}

export type StopRuleParams = {
	state: GameState
	fleet: Fleet
	system: number
}

export type StopRule = (params: StopRuleParams) => boolean

export type ClosedRuleParams = {
	state: GameState
	empire: number
	system: number
}

export type ClosedRule = (params: ClosedRuleParams) => boolean

export type TransitRules = {
	closed: ClosedRule[]
	avoided: ClosedRule[]
	stops: StopRule[]
}

export type PathFromParams = {
	state: GameState
	fleet: Fleet
	from: number
	to: number
	mover: Mover
	closed: ReadonlySet<number>
}

export type AvoidParams = RouteParams & {
	closed: ReadonlySet<number>
}

export type ClosedForParams = {
	state: GameState
	empire: number
	origin: number
	rules: ClosedRule[]
	stops: readonly number[]
}


export type StartParams = {
	state: GameState
	fleet: Fleet
	from: number
}
