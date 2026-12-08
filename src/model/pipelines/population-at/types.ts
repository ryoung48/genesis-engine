import type { GenesisLandmarks } from "@/model/geography/terrain/landmarks/types"
import type { GenesisLocations } from "@/model/geography/terrain/locations/types"
import type { SphereMesh } from "@/model/mesh/types"
import type { SettlementSource } from "@/model/pipelines/settlement-at/types"
import type { FarmingResult } from "@/model/society/farming/types"
import type { LocationTradeGoods } from "@/model/society/infrastructure/trade/trade-goods/types"
import type { ProvincePopulation } from "@/model/society/population/types"

export interface PopulationInputs {
	seed: number
	planetRadiusKm: number | undefined
	mesh: SphereMesh
	settlement: SettlementSource
	landmarks: GenesisLandmarks
	climateZones: Uint8Array
	vegetation: Uint8Array
	topography: Uint8Array
	oceanCoastal: Uint8Array
	lakeCoastal: Uint8Array
	riverVisible: Uint8Array
	coastal: Uint8Array
	pastaClimate: Uint8Array | undefined
	locations: GenesisLocations | undefined
}

export interface PopulationAtParams {
	inputs: PopulationInputs
	leaderLevel: number
}

export interface PopulationAt {
	population: ProvincePopulation
	farming: FarmingResult
	tradeGoods: LocationTradeGoods | undefined
	settledMask: Uint8Array
	agrarianShare: Float32Array
	statehoodMask: Uint8Array | undefined
	settlementYear: number
}
