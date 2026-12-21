import type { GameState } from "@/model/starreach/state/types"

export type MarketResource =
	| "energy"
	| "minerals"
	| "food"
	| "alloys"
	| "consumer-goods"
	| "nebular-gas"
	| "lattice-crystals"
	| "volatile-particulates"
	| "void-ore"
	| "dark-flux"
	| "living-metal" // M27

export type MarketDirection = "buy" | "sell"

export type MarketVenue = "galactic" | "internal"

export type MarketTradeCommand = {
	kind: "market-trade"
	empire: number
	resource: MarketResource
	amount: number
	direction: MarketDirection
}

export type MarketRejection =
	| "invalid-empire"
	| "unknown-resource"
	| "resource-unlisted"
	| "invalid-amount"
	| "over-trade-limit"
	| "trade-short"
	| "stock-short"

export type MarketResult = { accepted: true } | { accepted: false; reason: MarketRejection }

export type MarketParams = {
	state: GameState
	command: MarketTradeCommand
}

export type MarketLedger = {
	trades: number
	bought: Record<string, number>
	sold: Record<string, number>
	spent: number
	earned: number
}

export type MarketState = {
	galactic: Record<string, number>
	internal: Record<string, number>[]
	listed: string[]
	ledgers: MarketLedger[]
}

export type StateRef = {
	state: GameState
}

export type EmpireRef = StateRef & {
	empire: number
}

export type ResourceRef = EmpireRef & {
	resource: string
}

export type QuoteParams = ResourceRef & {
	amount: number
	direction: MarketDirection
}

export type Quote = {
	units: number
	gross: number
	total: number
	fluctuationAfter: number
}

export type FluctuationsParams = {
	fluctuations: Record<string, number>
	venue: MarketVenue
}

export type RelaxParams = {
	fluctuation: number
	venue: MarketVenue
}

export type PriceParams = {
	base: number
	fluctuation: number
}

export type PricesParams = EmpireRef
