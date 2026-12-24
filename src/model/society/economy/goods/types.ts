import type { CommodityId } from "@/model/geography/terrain/deposits/commodities/types"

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
	// Deposits it is mined from.
	ores: readonly CommodityId[]
	// Materials a town needs, one of each group; empty for raw goods.
	inputs: readonly (readonly string[])[]
	// Carriage cost over value, against grain's.
	freight: number
	// A craft only great cities make.
	rare: boolean
	// A craft that needs an ocean coast.
	coastal: boolean
	// Everyday food, eaten where it is made before any is traded.
	food: boolean
	// Dug or made where it is used, never carried between markets.
	local: boolean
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
