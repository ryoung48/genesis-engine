import type { AppliedReward } from "@/model/starreach/events/rewards/types"
import type { Chain } from "@/model/starreach/events/types"
import type { GameState } from "@/model/starreach/state/types"

export type SlotValues = Record<string, string>

export type FillParams = {
	text: string
	slots: SlotValues
}

export type PickParams = {
	state: GameState
	chain: Chain
	tag: string
	pool: readonly string[]
}

export type TextRef = {
	state: GameState
	chain: Chain
}

export type OptionLabelParams = {
	state: GameState
	chain: Chain
	stance: string
}

export type OutcomeParams = {
	state: GameState
	chain: Chain
	applied: AppliedReward
}

export type SentenceParams = {
	line: string
}

export type RecapParams = {
	lines: readonly string[]
}

export type BodyPhraseParams = {
	state: GameState
	body: number
}

export type ArticleParams = {
	word: string
}

export type SlotsParams = {
	state: GameState
	chain: Chain
}
