import type { HistoryState, War } from "@/model/history/sim/engine/state/types"

export interface NationParams {
	state: HistoryState
	nation: number
}

export interface MemberParams extends NationParams {
	war: War
}
