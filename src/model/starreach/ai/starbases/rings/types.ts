import type { Colony } from "@/model/starreach/colonies/types"
import type { Ring, RingCommand } from "@/model/starreach/starbases/rings/types"
import type { GameState } from "@/model/starreach/state/types"
import type { RingMatch, RingPriority } from "@/model/starreach/tables/types"

export type EmpireParams = {
	state: GameState
	empire: number
}

export type BodyParams = {
	state: GameState
	body: number
}

export type RingStepParams = EmpireParams & {
	ring: Ring
}

export type PriorityParams = {
	state: GameState
	ring: Ring
	entry: RingPriority
	kind: "module" | "building"
}

export type MatchParams = {
	state: GameState
	colony: Colony
	match: RingMatch
}

export type CommandCostParams = {
	ring: Ring
	command: RingCommand
}

export type AttemptParams = EmpireParams & {
	ring: Ring
	command: RingCommand
}

export type SiteWeightParams = EmpireParams & {
	colony: Colony
}

export type SystemRef = {
	state: GameState
	system: number
}
