import type { AttitudeBehaviour } from "@/model/starreach/tables/types"
import type { GameState } from "@/model/starreach/state/types"

export type AttitudeId =
	| "neutral"
	| "wary"
	| "receptive"
	| "unfriendly"
	| "rival"
	| "hostile"
	| "cordial"
	| "friendly"
	| "protective"
	| "loyal"
	| "disloyal"
	| "overlord"
	| "patronizing"
	| "dismissive"
	| "enigmatic"

export type AttitudeRef = {
	state: GameState
	holder: number
	target: number
}

export type BehaviourRef = AttitudeRef & {
	behaviour: AttitudeBehaviour
}

export type AcceptanceTermRef = {
	alliance: number
	coexist: number
	other: number
	attack: number
}

export type TermRef = AttitudeRef & {
	terms: AcceptanceTermRef
}

export type WarmthRef = AttitudeRef & {
	opinion: number
	adjacent: boolean
}
