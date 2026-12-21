import type { GameState } from "@/model/starreach/state/types"

export type SystemParams = {
	state: GameState
	system: number
}

export type EmpireParams = {
	state: GameState
	empire: number
}

export type BaseParams = SystemParams & {
	empire: number
}
