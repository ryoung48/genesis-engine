import type { GameState } from "@/model/starreach/state/types"

export type EmpireParams = {
	state: GameState
	empire: number
}

export type PolicyChoiceParams = EmpireParams & {
	options: string[]
}
