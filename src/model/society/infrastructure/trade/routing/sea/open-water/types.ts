import type { SeaNeighborPairsParams } from "@/model/society/infrastructure/trade/routing/sea/types"
import type { RouteWorld } from "@/model/society/infrastructure/trade/routing/types"

export interface OpenWaterLimitParams {
	leaderLevel: number
}

export interface OpenWater {
	// 1 beyond reach of land.
	region: Uint8Array
	// Kilometres of open water by adjacency slot, 0 within reach of land.
	slotKm: Float32Array
}

export interface OpenWaterFieldParams {
	state: RouteWorld
	planetRadiusKm: number | undefined
}

export interface LongestStretchParams {
	state: RouteWorld
	openWater: OpenWater
	pathRegions: number[]
}

export interface OpenWaterPairsParams
	extends Pick<
		SeaNeighborPairsParams,
		"state" | "openWater" | "waterLandmark" | "candidates" | "waterDepthPenalty"
	> {
	limitKm: number
}

export interface OpenWaterPathParams {
	state: RouteWorld
	openWater: OpenWater
	waterLandmark: number
	waterDepthPenalty: Float32Array
	limitKm: number
	edgeUsed: Uint32Array
	startRegion: number
	endRegion: number
}

export interface SailedLabels {
	cost: number[]
	region: number[]
	// Kilometres sailed since the ship last passed within reach of land.
	openKm: number[]
	previous: number[]
	owner: number[]
}

export interface SailedStep {
	label: number
	slot: number
	openKm: Float64Array
	owner: Int32Array
}

export interface SailParams {
	state: RouteWorld
	openWater: OpenWater
	waterLandmark: number
	waterDepthPenalty: Float32Array
	limitKm: number
	edgeUsed: Uint32Array | null
	sources: number[]
	labels: SailedLabels
	target: number
	onStep: (step: SailedStep) => void
}

export interface SailedLabel {
	region: number
	cost: number
	openKm: number
	previous: number
	owner: number
}

export interface RegionPair {
	from: number
	to: number
}
