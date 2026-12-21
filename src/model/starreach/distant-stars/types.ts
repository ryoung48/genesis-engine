import type { GameState } from "@/model/starreach/state/types"
import type { Chain } from "@/model/starreach/events/types"
import type { SituationEventRow } from "@/model/starreach/tables/types"

export type StateRef = {
	state: GameState
}

export type ChainParams = StateRef & {
	chain: Chain
}

export type FireParams = StateRef & {
	empire: number
	event: string
}

export type StoryParams = StateRef & {
	empire: number
}

export type EventOption = SituationEventRow["options"][number]

export type PickParams = StateRef & {
	empire: number
	event: string
	options: EventOption[]
}
