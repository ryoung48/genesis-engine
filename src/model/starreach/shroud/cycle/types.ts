import type { GameState } from "@/model/starreach/state/types"

export type EmpireRef = {
	state: GameState
	empire: number
}

export type RuleParams = EmpireRef & {
	name: string
}
