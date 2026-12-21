import type { Operation, StartOperationCommand } from "@/model/starreach/espionage/types"
import type { GameState } from "@/model/starreach/state/types"
import type { OperationRow } from "@/model/starreach/tables/types"

export type OperationRef = {
	state: GameState
	operation: Operation
}

export type OperationKindRef = {
	state: GameState
	empire: number
	target: number
	kind: OperationRow["id"]
}

export type RollParams = {
	state: GameState
	operation: Operation
}

export type RollResult = {
	score: number
	die: number
}

export type OpinionSpreadParams = {
	state: GameState
	operation: Operation
	modifier: string
}

export type FinishParams = {
	state: GameState
	operation: Operation
	outcome: "success" | "cancelled"
}

export type StartParams = {
	state: GameState
	command: StartOperationCommand
}
