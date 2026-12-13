import type { SerializedGenesisWorld } from "@/model/worker-protocol/types"

export interface TradeFlowGood {
	good: number
	value: number
	price: number
}

export interface TradeFlow {
	from: number
	to: number
	fromRegion: number
	toRegion: number
	value: number
	dominantGood: number
	goods: TradeFlowGood[]
}

export type TradeFlowsView = "routes" | "links"

export interface TradeFlowsParams {
	world: SerializedGenesisWorld
	good: number | null
	view: TradeFlowsView
}

export interface TradeFlowLine {
	flow: TradeFlow
	color: [number, number, number]
	widthPx: number
	arc: number[]
	tipIndex: number
	arrow: number[]
}

export interface TradeFlowLayoutParams {
	flows: readonly TradeFlow[]
	r_xyz: Float32Array
}

export interface TradeFlowArcParams {
	from: readonly number[]
	to: readonly number[]
}

export interface TradeFlowArc {
	points: number[]
	tipIndex: number
}

export interface TradeFlowArrowParams {
	points: readonly number[]
	tipIndex: number
	size: number
}

export interface TradeFlowPair {
	market: number
	neighbour: number
	link: number
}
