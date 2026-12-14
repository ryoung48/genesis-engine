import type { GenesisLocations } from "@/model/geography/terrain/locations/types"
import type { SphereMesh } from "@/model/mesh/types"
import type { Route } from "@/model/society/infrastructure/transport/types"
import type { GenesisProvinces } from "@/model/society/types"

export type ExportSource = "raw" | "craft"

export interface TradeProfileParams {
	provinces: GenesisProvinces
	locations: GenesisLocations
	mesh: Pick<SphereMesh, "r_xyz" | "regionArea" | "numRegions">
	sovereign: Int32Array
	urbanPopulation: Float32Array
	ruralPopulation: Float32Array
	techLevel: Float32Array
	material: Uint8Array
	settlementRegions: Int32Array | null
	routes: readonly Route[]
	planetRadiusKm: number
}

export interface TradeProfiles {
	tier: Uint8Array
	foodImporter: Uint8Array
	craftOffset: Int32Array
	craftGood: Uint8Array
	exportOffset: Int32Array
	exportGood: Uint8Array
	exportSource: Uint8Array
	exportBuyerOffset: Int32Array
	exportBuyer: Int32Array
	importOffset: Int32Array
	importGood: Uint8Array
	importReason: Uint8Array
	importPartner: Int32Array
	importScope: Uint8Array
	importDecimas: Float32Array
}

export interface TradeProfileBuild {
	tradeProfiles: TradeProfiles
	markets: Int32Array
}

export interface IsStateParams {
	params: TradeProfileParams
	province: number
}

export interface RawExportsParams {
	params: TradeProfileParams
	foodImporter: Uint8Array
}

export interface ProvinceListParams {
	profiles: TradeProfiles
	province: number
}

export interface ExportEntry {
	good: number
	source: ExportSource
	buyers: number[]
}
