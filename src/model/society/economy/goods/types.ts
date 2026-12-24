import type { CommodityId } from "@/model/geography/terrain/deposits/commodities/types"
import type { SystemId } from "@/model/geography/terrain/deposits/systems/types"

export type PriceStep = readonly [number, number]

export interface GoodSpec {
	key: string
	name: string
	hex: string
	// Price from each leading tech level on, lowest level first.
	prices: readonly PriceStep[]
	minTechLevel: number
	// Leading tech level from which the good is no longer traded.
	maxTechLevel: number
	// Trade goods table labels a location may draw for it.
	labels: readonly string[]
	// Labels that name the province only when nothing else is there.
	fallbackLabels: readonly string[]
	// Deposits it is mined from.
	ores: readonly CommodityId[]
	// Deposit systems of those ores that count; empty for all of them.
	systems: readonly SystemId[]
	// Materials a town needs, one of each group; empty for raw goods.
	inputs: readonly (readonly string[])[]
}

export interface Good extends Omit<GoodSpec, "hex" | "inputs"> {
	index: number
	color: [number, number, number]
	inputs: readonly Int32Array[]
}

export interface PriceParams {
	good: number
	leaderLevel: number
}

export interface TradedParams {
	good: number
	techLevel: number
	leaderLevel: number
}
