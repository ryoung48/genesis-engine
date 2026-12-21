import type { GameState } from "@/model/starreach/state/types"
import type { BranchOfficeBuildingRow } from "@/model/starreach/tables/types"

export type BranchOffice = {
	id: number
	owner: number
	colony: number
	building: string
	buildLeft: number
	value: number
	legal: boolean
	since: number
	closeDay: number
}

export type OfficeCooldown = { owner: number; colony: number; until: number }

export type BranchOfficesState = {
	nextOffice: number
	offices: BranchOffice[]
	cooldowns: OfficeCooldown[]
}

export type BranchOfficeAction =
	| { action: "establish"; colony: number }
	| { action: "close"; office: number }
	| { action: "build"; office: number; building: string }

export type BranchOfficeCommand = {
	kind: "branch-office"
	empire: number
	op: BranchOfficeAction
}

export type BranchOfficeRejection =
	| "invalid-empire"
	| "not-megacorp"
	| "unknown-colony"
	| "own-colony"
	| "unsupported-host"
	| "no-tie"
	| "at-war-or-truce"
	| "has-office"
	| "cooldown"
	| "unaffordable"
	| "unknown-office"
	| "unknown-building"
	| "not-allowed"
	| "no-slot"
	| "building-busy"

export type BranchOfficeResult = { accepted: true } | { accepted: false; reason: BranchOfficeRejection }

export type BranchOfficeParams = {
	state: GameState
	command: BranchOfficeCommand
}

export type StateRef = { state: GameState }

export type EmpireRef = StateRef & { empire: number }

export type ColonyRef = StateRef & { colony: number }

export type OwnerColonyRef = EmpireRef & { colony: number }

export type OfficeAtParams = StateRef & { owner: number; colony: number }

export type OfficeRef = StateRef & { office: BranchOffice }

export type BuildRef = OfficeRef & { building: BranchOfficeBuildingRow }

export type CostParams = EmpireRef & { jumps: number }

export type JumpsRef = EmpireRef & { colony: number }
