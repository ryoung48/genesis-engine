import type {
	TradeFlows,
	TradeNetwork,
} from "@/model/society/economy/trade-nodes/types"
import type { SerializedGenesisWorld } from "@/model/worker-protocol/types"

export interface TradeMap {
	network: TradeNetwork
	// Node × good: value the market's own locations make.
	made: Float64Array
	flows: TradeFlows
	// Map cell each node is drawn at.
	regions: number[]
}

export interface TradeFlow {
	fromRegion: number
	toRegion: number
	value: number
	// The good chosen, or the one worth most on the link.
	good: number
}

export interface TradeFlowsParams {
	trade: TradeMap
	good: number | null
}

export interface TradeHoverParams extends TradeFlowsParams {
	province: number
	getProvinceName: (province: number) => string
}

export interface TradeHoverLine {
	label: string
	value: string
	color: string | null
}

export interface AnchorParams {
	world: SerializedGenesisWorld
	province: number
}

export interface TradeFlowLine {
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
