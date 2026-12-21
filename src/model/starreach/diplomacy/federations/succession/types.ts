import type { SuccessionPower } from "@/model/starreach/diplomacy/federations/laws/rules/types"
import type { Federation } from "@/model/starreach/diplomacy/federations/types"
import type { GameState } from "@/model/starreach/state/types"

export type PowerRef = {
	state: GameState
	empire: number
	power: SuccessionPower
}

export type PowerRule = (ref: PowerRef) => number

export type SetPowerRuleParams = {
	rule: PowerRule
}

export type SuccessionRef = {
	state: GameState
	federation: Federation
}

export type RankedRef = SuccessionRef & {
	pool: number[]
}
