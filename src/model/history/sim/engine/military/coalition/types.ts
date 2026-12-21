import type { HistoryState, War } from "@/model/history/sim/engine/state/types"

export interface StateParams {
	state: HistoryState
}

export interface NationParams extends StateParams {
	nation: number
}

export interface CallParams extends NationParams {
	leader: number
	target: number
	side: WarSide
	war: War | null
}

export interface ReadyParams extends NationParams {
	exhaustion: Map<number, boolean>
	war: War | null
}

export interface EligibleParams extends CallParams {
	exhaustion: Map<number, boolean>
}

export interface CandidateSideParams extends StateParams {
	leader: number
	target: number
	side: WarSide
	war: War | null
}

export interface SideParams {
	war: War
	side: WarSide
}

export interface WarParams extends StateParams {
	war: War
}

export interface MembersParams extends WarParams {
	members: Record<number, WarSide>
}

export type WarSide = "attacker" | "defender"
