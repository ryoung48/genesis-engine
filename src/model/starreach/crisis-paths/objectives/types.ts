import type { PathRecord } from "@/model/starreach/crisis-paths/types"
import type { GameState } from "@/model/starreach/state/types"

export type StateRef = {
	state: GameState
}

export type RewardRef = StateRef & {
	id: string
}

export type CompleteRef = RewardRef & {
	record: PathRecord
	times: number
}

export type BankRef = RewardRef & {
	record: PathRecord
	amount: number
}
