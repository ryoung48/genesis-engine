import type { GameState } from "@/model/starreach/state/types"

export type EmpireFiringParams = {
	state: GameState
	empire: number
}

export type TargetParams = EmpireFiringParams & {
	system: number
}
