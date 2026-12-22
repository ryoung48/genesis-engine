import type { WarSide } from "@/model/history/sim/engine/military/coalition/types"
import type { Passage } from "@/model/history/sim/engine/military/passage/types"
import type { BattleOutcome } from "@/model/history/sim/engine/military/types"
import type { HistoryState, War } from "@/model/history/sim/engine/state/types"
import type { SharedRng } from "@/model/shared/random/rng"

export interface RunBattleParams {
	state: HistoryState
	warIdx: number
	eventAttacker: number
	rng: SharedRng
}

export interface ResolveTargetParams {
	state: HistoryState
	war: War
	attacker: number
	rng: SharedRng
}

export interface BattleTarget {
	attacker: number
	defender: number
	province: number
	passage: Passage
}

export interface NextBattleTimeParams {
	state: HistoryState
	outcome: BattleOutcome
	rng: SharedRng
}

export interface ArrivalParams extends BattleTarget {
	state: HistoryState
	war: War
}

export interface InterceptedParams {
	state: HistoryState
	war: War
	side: WarSide
	passage: Passage
	rng: SharedRng
}

export interface CampParams {
	war: War
	side: WarSide
}

export interface ReachableParams {
	state: HistoryState
	war: War
	side: WarSide
	provinces: number[]
}

export interface Reachable {
	province: number
	passage: Passage
}

export interface SettleCampsParams extends BattleTarget {
	war: War
	attackerWon: boolean
	defended: boolean
}

export interface FindInvasionTargetParams {
	state: HistoryState
	war: War
	rng: SharedRng
}

export interface FindReconquestTargetParams {
	state: HistoryState
	war: War
}

export interface RunNavalParams extends BattleTarget {
	state: HistoryState
	war: War
	// Whether the enemy's fleet caught the attacker's army at sea.
	intercepted: boolean
	rng: SharedRng
}
