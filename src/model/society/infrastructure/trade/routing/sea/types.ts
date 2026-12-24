import type { OpenWater } from "@/model/society/infrastructure/trade/routing/sea/open-water/types"
import type {
	RoutePairWork,
	RouteWorld,
	SeaCandidateGroup,
	SeaNeighborWorkspace,
	SearchWorkspace,
} from "@/model/society/infrastructure/trade/routing/types"
import type { Route } from "@/model/society/infrastructure/transport/types"

export interface AppendSeaRoutesParams {
	state: RouteWorld
	candidateGroups: SeaCandidateGroup[]
	waterDepthPenalty: Float32Array
	openWater: OpenWater
	openWaterLimitKm: number
	workspace: SearchWorkspace
	neighborWorkspace: SeaNeighborWorkspace
	seaUsage: Uint32Array
	urbanPopulation: Float32Array
	planetRadiusKm: number | undefined
	routes: Route[]
	work: RoutePairWork
}

export interface SeaCandidatesParams {
	state: RouteWorld
	settlementRegions: Int32Array
	settlementWaterLandmarks: Int32Array
	settlementPortRegions: Int32Array
	urbanPopulation: Float32Array
	membership: Uint8Array | null
}

export interface SeaRouteLimitParams {
	state: RouteWorld
	sourcePopulation: number
	targetPopulation: number
}

export interface SeaNeighborPairsParams {
	state: RouteWorld
	waterLandmark: number
	candidates: SeaCandidateGroup["candidates"]
	waterDepthPenalty: Float32Array
	workspace: SeaNeighborWorkspace
	openWater: OpenWater
	openWaterLimitKm: number
}

export interface SeaPathParams {
	state: RouteWorld
	workspace: SearchWorkspace
	startRegion: number
	endRegion: number
	waterLandmark: number
	edgeUsed: Uint32Array
	waterDepthPenalty: Float32Array
	openWater: OpenWater
	openWaterLimitKm: number
}

export interface WaterDepthPenaltyParams {
	state: RouteWorld
	planetRadiusKm: number | undefined
}
