import type { GameState } from "@/model/starreach/state/types"

export type EmpireRef = {
	state: GameState
	empire: number
}

export type AnswerParams = EmpireRef & {
	accept: boolean
	replace: string
}

export type Answered = { accepted: true } | { accepted: false; reason: "no-great-offer" | "unknown-replacement" }
