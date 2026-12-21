import type { GameState } from "@/model/starreach/state/types"
import type { ArmyKind } from "@/model/starreach/tables/types"

export type ArmyPlace = "garrison" | "transport" | "landing" | "landed"

export type Army = {
	id: number
	empire: number
	kind: ArmyKind
	health: number
	morale: number
	place: ArmyPlace
	colony: number
	ship: number
	landingLeft: number
}

export type RecruitOrder = {
	empire: number
	colony: number
	army: ArmyKind
	remaining: number
}

export type PlanetStatus = {
	colony: number
	health: number
	quietDays: number
	popCooldown: number
}

export type EmpireLedger = {
	assaultLost: number
	defenseLost: number
	assaultPeak: number
	popsKilled: number
}

export type ArmiesState = {
	nextArmy: number
	armies: Army[]
	recruits: RecruitOrder[]
	planets: PlanetStatus[]
	ledger: EmpireLedger[]
}

export type Occupation = {
	colony: number
	owner: number
	occupier: number
	system: number
	pops: number
}

export type BuildArmyCommand = {
	kind: "build-army"
	empire: number
	colony: number
	army: ArmyKind
}

export type InvadeCommand = {
	kind: "invade"
	empire: number
	fleet: number
	colony: number
}

export type ArmyCommand = BuildArmyCommand | InvadeCommand

export type ArmyRejection =
	| "invalid-empire"
	| "unknown-colony"
	| "not-owner"
	| "occupied"
	| "missing-tech"
	| "not-assault"
	| "no-source"
	| "queue-full"
	| "unaffordable"
	| "unknown-fleet"
	| "not-transport"
	| "wrong-system"
	| "no-armies"
	| "not-at-war"
	| "system-not-controlled"
	| "hostile-ships"

export type ArmyResult = { accepted: true } | { accepted: false; reason: ArmyRejection }

export type ArmyParams = {
	state: GameState
	command: ArmyCommand
}

export type ArmyStep = {
	state: GameState
}

export type ColonyArmiesParams = {
	state: GameState
	colony: number
}

export type EmpireArmiesParams = {
	state: GameState
	empire: number
}

export type CostParams = {
	state: GameState
	empire: number
	army: ArmyKind
}

export type RecruitCost = {
	minerals: number
	upkeepEnergy: number
}

export type DefenseTargetParams = {
	state: GameState
	colony: number
}

export type ReleaseParams = {
	state: GameState
	colony: number
}

export type InvasionParams = {
	state: GameState
	colony: number
}

export type CarriedParams = {
	state: GameState
	fleet: number
}

export type JoinFleetParams = {
	state: GameState
	empire: number
	system: number
	armyId: number
}

export type OccupyParams = {
	state: GameState
	colony: number
}

export type PowerParams = {
	state: GameState
	armies: readonly Army[]
}

export type TransportParams = {
	state: GameState
	empire: number
	system: number
	armyId: number
}

export type LandParams = {
	state: GameState
	fleet: number
	colony: number
}

export type DefendersParams = {
	state: GameState
	colony: number
}

export type HostileHereParams = {
	state: GameState
	empire: number
	system: number
}

export type SpawnDefenseParams = {
	state: GameState
	colony: number
	count: number
}

export type BuildParams = {
	state: GameState
	command: BuildArmyCommand
}

export type InvadeParams = {
	state: GameState
	command: InvadeCommand
}

export type RestingParams = {
	state: GameState
	empire: number
	system: number
}
