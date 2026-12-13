import type { EconomyInput } from "@/model/society/economy/production/types"

export interface Consumers {
	count: number
	settlements: number
	market: Int32Array
	province: Int32Array
	points: Float64Array
	productivity: Float64Array
	techLevel: Float32Array
}

export interface ConsumersParams {
	input: EconomyInput
}

export interface NeedUnitsParams {
	points: number
	productivity: number
	category: number
}

export interface ConsumerNeedUnitsParams {
	consumers: Consumers
}

export interface LuxuryParams {
	techLevel: number
	urban: boolean
	produced: Uint8Array
	access: Float64Array | null
}

export interface ReferenceNeedParams {
	consumers: Consumers
	needUnits: Float64Array
	marketCount: number
	marketTechLevel: Float32Array
	produced: Uint8Array
	access: Float64Array
}

export interface AccessibleParams {
	marketCount: number
	production: Float64Array
	distance: Float64Array
	reachDecimas: Float64Array
}

export interface SharesParams {
	consumers: Consumers
	marketCount: number
	access: Float64Array
	produced: Uint8Array
	scope: "food" | "rest"
	into: Float64Array
}

export interface AffordabilityParams {
	consumers: Consumers
	shares: Float64Array
	needUnits: Float64Array
	income: Float64Array
	price: Float64Array
}

export interface Affordability {
	factor: Float64Array
	spending: Float64Array
}

export interface AssignParams {
	consumers: Consumers
	shares: Float64Array
	needUnits: Float64Array
	factor: Float64Array
}

export interface MetParams {
	consumers: Consumers
	assigned: Float64Array
	needUnits: Float64Array
	fill: Float64Array
	provinceCount: number
	marketCount: number
}

export interface NeedsMet {
	needsMet: Float32Array
	needsMetOverall: Float32Array
	need: Float64Array
	supplied: Float64Array
}
