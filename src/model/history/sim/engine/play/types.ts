import type { RulerRef } from "@/model/history/record/rulers/types"
import type { Dilemma } from "@/model/history/sim/engine/play/dilemmas/types"
import type {
	Disposition,
	HistoryState,
	Relation,
	War,
	WarGoal,
} from "@/model/history/sim/engine/state/types"
import type { SharedRng } from "@/model/shared/random/rng"

export type PlayAction =
	| { kind: "start"; realm: number }
	| { kind: "war"; target: number }
	| { kind: "marriage"; target: number }
	| { kind: "gift"; target: number }
	| { kind: "peace"; war: number }
	| { kind: "quit" }
	| { kind: "independence" }
	| { kind: "murder"; target: number }
	| { kind: "incite"; target: number }
	| { kind: "answer"; choice: number }

export interface PlayRealm {
	realm: number
	// Null for land with no ruler.
	ruler: RulerRef | null
	age: number
	provinces: number
	soldiers: number
	treasury: number
	overlord: number
}

export interface PlayOption {
	// Empty when the action is open, otherwise why it is not.
	blocked: string
	// Chance the other side agrees; 1 when it has no say.
	chance: number
}

export interface PlayNeighbor extends PlayRealm {
	attitude: Disposition
	relation: Relation
	married: boolean
	war: PlayOption
	marriage: PlayOption
	gift: PlayOption
	giftCost: number
	murder: PlayOption
	incite: PlayOption
	murderCost: number
	inciteCost: number
}

export interface PlayWar {
	war: number
	enemy: number
	attacking: boolean
	goal: WarGoal
	// From the player's side, -100 to 100.
	score: number
	peace: PlayOption
}

export type PlayAlertKind =
	| "war declared"
	| "war ended"
	| "new ruler"
	| "vassalized"
	| "freed"
	| "game over"
	| "event"

export interface PlayAlert {
	kind: PlayAlertKind
	// The other realm involved, or -1.
	realm: number
}

export interface PlayView {
	self: PlayRealm | null
	// The realm last asked about: a neighbor with its actions, or a stranger.
	selected: PlayNeighbor | null
	neighbors: PlayNeighbor[]
	wars: PlayWar[]
	alerts: PlayAlert[]
	dilemma: Dilemma | null
	// What the last action led to; empty after a plain tick.
	message: string
}

export interface PlayStateParams {
	state: HistoryState
}

export interface PlayRealmParams {
	state: HistoryState
	realm: number
}

export interface PlayTargetParams {
	state: HistoryState
	target: number
}

export interface PlayShareParams {
	state: HistoryState
	share: number
}

export interface PlaySchemeParams {
	state: HistoryState
	target: number
	share: number
	chance: number
}

export interface PlayWarParams {
	state: HistoryState
	war: War
}

export interface PlayFollowParams {
	state: HistoryState
	rng: SharedRng
}

export interface PlayActParams {
	state: HistoryState
	action: PlayAction
	rng: SharedRng
}

export interface PlayViewParams {
	state: HistoryState
	// A province to describe, or -1.
	province: number
	alerts: PlayAlert[]
	message: string
}
