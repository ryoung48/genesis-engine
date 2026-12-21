import type { ContractKind } from "@/model/starreach/nomads/types"
import type { GameState } from "@/model/starreach/state/types"

export type EspionageRow = {
	kind: ContractKind
	cost: number
	max: number
	minPlanets: number
	maxPlanets: number
	extra: number
	intel: number
}

export type TargetParams = { state: GameState; target: number }

export type NetworkParams = { state: GameState; issuer: number }

export type ProjectParams = { state: GameState; target: number; flagged: number[] }
