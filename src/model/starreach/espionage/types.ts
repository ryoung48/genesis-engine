import type { GameState } from "@/model/starreach/state/types"
import type { IntelCategory, OperationId } from "@/model/starreach/tables/types"

export type SpyNetwork = {
	empire: number
	target: number
	level: number
	progress: number
	reserved: number
}

export type Operation = {
	empire: number
	target: number
	kind: OperationId
	successes: number
	rolls: number
	revealed: boolean
	start: number
	fired: number
}

export type OperationOutcome = "success" | "cancelled"

export type OperationRecord = {
	empire: number
	target: number
	kind: OperationId
	start: number
	end: number
	rolls: number
	revealed: boolean
	outcome: OperationOutcome
}

export type EspionageState = {
	intel: Float64Array
	networks: SpyNetwork[]
	operations: Operation[]
	records: OperationRecord[]
}

export type BuildSpyNetworkCommand = {
	kind: "build-spy-network"
	empire: number
	target: number
}

export type StartOperationCommand = {
	kind: "start-operation"
	empire: number
	target: number
	operation: OperationId
}

export type EspionageCommand = BuildSpyNetworkCommand | StartOperationCommand

export type EspionageRejection =
	| "invalid-empire"
	| "same-empire"
	| "eliminated"
	| "no-contact"
	| "network-exists"
	| "no-network"
	| "no-envoy"
	| "operation-running"
	| "unknown-operation"
	| "operation-unavailable"
	| "network-too-weak"
	| "unaffordable-operation"

export type EspionageResult = { accepted: true } | { accepted: false; reason: EspionageRejection }

export type EspionageParams = {
	state: GameState
	command: EspionageCommand
}

export type StateRef = {
	state: GameState
}

export type PairRef = {
	state: GameState
	empire: number
	target: number
}

export type OperationRef = PairRef & {
	operation: OperationId
}

export type CategoryRef = {
	category: IntelCategory
}
