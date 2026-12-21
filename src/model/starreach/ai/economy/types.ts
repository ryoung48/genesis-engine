import type { BudgetCategory } from "@/model/starreach/ai/budget/types"
import type { Colony } from "@/model/starreach/colonies/types"
import type { QueueCommand } from "@/model/starreach/colonies/queue/types"
import type { Command } from "@/model/starreach/commands/types"
import type { DeficitResource, ResourceId } from "@/model/starreach/economy/types"
import type { GameState } from "@/model/starreach/state/types"

export type EmpireParams = {
	state: GameState
	empire: number
}

export type ColonyParams = {
	state: GameState
	colony: Colony
}

export type TryParams = {
	state: GameState
	command: Command
	category: BudgetCategory
}

export type Offer = {
	colony: Colony
	command: QueueCommand
	price: number
	affordable: boolean
	minerals: number
}

export type OfferParams = ColonyParams & {
	command: QueueCommand | undefined
}

export type Outcome = "queued" | "waiting" | "none"

export type DeficitRank = {
	resource: DeficitResource
	flagged: boolean
	net: number
}

export type MetricParams = EmpireParams & {
	metric: ResourceId
}

export type ColoniesParams = {
	state: GameState
	colonies: readonly Colony[]
}

export type OffersParams = ColoniesParams & {
	goal: ResourceId | undefined
}

export type ServingParams = ColoniesParams & {
	metric: ResourceId
}

export type PrioritizeParams = ColoniesParams & {
	goals: readonly ResourceId[]
}

export type QueueFirstParams = {
	state: GameState
	offers: readonly Offer[]
}

export type RankedColony = {
	colony: Colony
	rank: number
}

export type RuralParams = {
	state: GameState
	colony: Colony
	needs: readonly RuralResource[]
}

export type RuralResource = "food" | "energy" | "minerals"
