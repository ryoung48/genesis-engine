import type { Dilemma } from "@/model/history/sim/engine/play/dilemmas/types"
import type { HistoryState } from "@/model/history/sim/engine/state/types"

export interface Player {
	realm: number
	dynasty: number
	// Wars and ruler already reported, so each change is announced once.
	seenWars: Set<number>
	seenRuler: number
	seenOverlord: number
	// Per realm, when the player may next send it a proposal.
	retryAt: Map<number, number>
	// The character event waiting for an answer.
	dilemma: Dilemma | null
	// Kept so one event does not come twice running.
	lastDilemma: Dilemma | null
}

export interface PlayerRealmParams {
	state: HistoryState
	p: number
}
