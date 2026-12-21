import type { Destruction } from "@/model/starreach/combat/types"
import type { Fleet } from "@/model/starreach/fleets/types"
import type { SharedRng } from "@/model/shared/random/rng"
import type { ModifierSet } from "@/model/starreach/modifiers/types"
import type { GameState } from "@/model/starreach/state/types"
import type { LeaderClassId } from "@/model/starreach/tables/types"

export type LeaderTarget =
	| { kind: "none" }
	| { kind: "fleet"; id: number }
	| { kind: "sector"; id: number }

export type Candidate = {
	name: string
	class: LeaderClassId
	ethic: string
	birthDay: number
	traits: string[]
	pendingNegative: number
}

export type Leader = Candidate & {
	id: number
	level: number
	xp: number
	offer: string[]
	assignment: LeaderTarget
	council: string
	isRuler: boolean
	isHeir: boolean
	isNode: boolean
	engaged: boolean
	battleKills: number
}

export type EmpireLeaders = {
	nextId: number
	roster: Leader[]
	pools: Record<LeaderClassId, Candidate[]>
	poolRefreshDay: number
}

export type RecruitLeaderCommand = {
	kind: "recruit-leader"
	empire: number
	class: LeaderClassId
	candidateIndex: number
}

export type DismissLeaderCommand = {
	kind: "dismiss-leader"
	empire: number
	leader: number
}

export type AssignLeaderCommand = {
	kind: "assign-leader"
	empire: number
	leader: number
	target: LeaderTarget
}

export type ChooseLeaderTraitCommand = {
	kind: "choose-leader-trait"
	empire: number
	leader: number
	trait: string
}

export type LeaderCommand =
	| RecruitLeaderCommand
	| DismissLeaderCommand
	| AssignLeaderCommand
	| ChooseLeaderTraitCommand

export type LeaderRejection =
	| "invalid-empire"
	| "bad-candidate"
	| "no-unity"
	| "unknown-leader"
	| "ruler-locked"
	| "wrong-target"
	| "missing-target"
	| "target-taken"
	| "no-offer"

export type LeaderResult = { accepted: true } | { accepted: false; reason: LeaderRejection }

export type LeaderParams = {
	state: GameState
	command: LeaderCommand
}

export type EmpireRef = {
	state: GameState
	empire: number
}

export type DayParams = {
	state: GameState
	destroyed: Destruction[]
}

export type ClassCountParams = {
	state: GameState
	empire: number
	class: LeaderClassId
}

export type TargetParams = {
	state: GameState
	empire: number
	target: LeaderTarget
}

export type TargetKeyParams = {
	target: LeaderTarget
}

export type FinishBattleParams = {
	state: GameState
	empire: number
	leader: Leader
}

export type GrantParams = {
	state: GameState
	empire: number
	leader: Leader
	amount: number
	scale: number
}

export type MonthlyBaseParams = {
	leader: Leader
}

export type MonthlyGainParams = {
	state: GameState
	empire: number
	leader: Leader
}

export type EmpireGainParams = {
	state: GameState
	empire: number
}

export type KillsParams = {
	state: GameState
	fleet: Fleet
	destroyed: Destruction[]
}

export type HireParams = {
	state: GameState
	empire: number
	rng: SharedRng
	class: LeaderClassId
	target: LeaderTarget
}

export type SeedEmpireParams = {
	state: GameState
	empire: number
	rng: SharedRng
}

export type AwardParams = {
	state: GameState
	empire: number
	leader: Leader
	amount: number
}

export type CouncilorXpParams = {
	mods: ModifierSet
	position: string
}

export type RecruitCostParams = EmpireRef & {
	candidate: Candidate
}

export type RecruitRewardParams = {
	state: GameState
	empire: number
	rng: SharedRng
	class: LeaderClassId
	level: number
}
