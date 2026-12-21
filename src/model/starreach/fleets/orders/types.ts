import type {
	FleetCommand,
	FleetResult,
	MergeFleetCommand,
	MoveFleetCommand,
	SplitFleetCommand,
} from "@/model/starreach/fleets/types"
import type { GameState } from "@/model/starreach/state/types"

export type OrderCommandParams = {
	state: GameState
	command: FleetCommand
}

export type MoveParams = {
	state: GameState
	command: MoveFleetCommand
}

export type MergeParams = {
	state: GameState
	command: MergeFleetCommand
}

export type SplitParams = {
	state: GameState
	command: SplitFleetCommand
}

export type OwnedParams = {
	state: GameState
	empire: number
	fleet: number
}

export type OwnedResult = FleetResult
