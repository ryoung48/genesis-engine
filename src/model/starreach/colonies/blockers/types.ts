import type { GameState } from "@/model/starreach/state/types"

export type ClearBlockerCommand = {
	kind: "clear-blocker"
	empire: number
	colony: number
	blockerIndex: number
}

export type BlockedParams = {
	buildings: readonly { id: string }[]
	blocker: string
}

export type RemoveParams = {
	state: GameState
	body: number
	blocker: string
}
