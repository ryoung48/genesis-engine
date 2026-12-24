import type { Vec3 } from "@/model/shared/math/vec3/types"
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

export interface TradePartner {
	name: string
	value: number
	// The good chosen, or the one worth most on the link.
	good: number
}

export interface UnitParams {
	r_xyz: Float32Array
	region: number
}

export interface MuteParams {
	rgb: Float32Array
	elevationKm: Float32Array
}

export interface TradeFlowCurveParams {
	from: Vec3
	to: Vec3
}

export interface TradeFlowLayerParams extends TradeFlowsParams {
	r_xyz: Float32Array
}

export interface TradeFlowLine {
	points: Vec3[]
	toRegion: number
	// Value against the widest route.
	share: number
	color: string
	// Light goods get a dark edge and dark goods a white one.
	light: boolean
}

export interface TradeFlowDot {
	region: number
	position: Vec3
	// Value passing through, against the busiest market.
	share: number
	// Value arrives and goes no further.
	end: boolean
}

export interface TradeFlowLayer {
	lines: TradeFlowLine[]
	dots: TradeFlowDot[]
}
