import type { Operation } from "@/model/starreach/espionage/types"
import type { OperationId } from "@/model/starreach/tables/types"
import type { GameState } from "@/model/starreach/state/types"

export type AllowedRef = {
	state: GameState
	empire: number
	target: number
	kind: OperationId
}

export type OperationRef = {
	state: GameState
	operation: Operation
}

export type StalledRef = {
	state: GameState
	empire: number
}
