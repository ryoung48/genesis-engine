import type { GameState } from "@/model/starreach/state/types"
import type { CasusBelliId } from "@/model/starreach/tables/types"
import type { PeaceHow, PeaceOutcome, WarRecord } from "@/model/starreach/war/types"

export type WarSummary = {
	id: number
	attacker: number
	defender: number
	casusBelli: CasusBelliId
	start: number
	end: number
	outcome: PeaceOutcome | "active"
	how: PeaceHow | "ongoing"
	members: number
	battles: number
	peakExhaustion: number
}

export type WarList = {
	summaries: WarSummary[]
	total: number
}

export type WarDetail = Omit<WarRecord, "outcome" | "how"> & {
	outcome: PeaceOutcome | "active"
	how: PeaceHow | "ongoing"
}

export type WarSummaryRef = {
	state: GameState
}

export type WarLookup = {
	state: GameState
	war: number
}
