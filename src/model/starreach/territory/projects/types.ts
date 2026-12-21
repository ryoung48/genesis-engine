import type { ResourceId } from "@/model/starreach/economy/types"
import type { FleetRole } from "@/model/starreach/fleets/types"
import type { GameState } from "@/model/starreach/state/types"

export type ProjectKind = "outpost" | "station" | "colony" | "megastructure" | "observation" // M23

export type Project = {
	kind: ProjectKind
	empire: number
	ship: number
	system: number
	body: number
	remaining: number
	totalDays: number
	// [JUSTIFICATION] only observation projects carry a mission id; every other project kind has nothing to record
	detail?: string // M23
}

export type Cost = {
	resource: ResourceId
	amount: number
}

export type ProjectRejection =
	| "invalid-empire"
	| "unknown-ship"
	| "not-owner"
	| "ship-busy"
	| "unknown-system"
	| "unknown-body"
	| "not-surveyed"
	| "system-owned"
	| "not-adjacent"
	| "not-owned-system"
	| "no-station-deposit"
	| "not-habitable"
	| "already-colonized"
	| "already-built"
	| "targeted"
	| "unreachable"
	| "unaffordable"

export type ProjectResult = { accepted: true } | { accepted: false; reason: ProjectRejection }

export type IdleParams = {
	state: GameState
	empire: number
	role: FleetRole
}

export type KindParams = {
	state: GameState
	empire: number
	kind: ProjectKind
}

export type TargetParams = {
	state: GameState
	kind: ProjectKind
	target: number
}

export type AdvanceParams = {
	state: GameState
}

export type AffordParams = {
	state: GameState
	empire: number
	cost: Cost
}

export type ChargeParams = AffordParams

export type StartParams = {
	state: GameState
	project: Omit<Project,"totalDays">
}

export type ShipCheckParams = {
	state: GameState
	empire: number
	ship: number
	role: FleetRole
}

export type ReachParams = {
	state: GameState
	ship: number
	system: number
}
