import type { GenesisLocations } from "@/model/geography/terrain/locations/types"
import type { SphereMesh } from "@/model/mesh/types"
import type { Consumers } from "@/model/society/economy/demand/types"
import type { PassResult } from "@/model/society/economy/manufactures/pass/types"
import type {
	EconomyInput,
	ReachSets,
} from "@/model/society/economy/production/types"
import type { Distances } from "@/model/society/economy/routing/types"
import type { GenesisProvinces } from "@/model/society/types"

export interface ManufacturesParams {
	provinces: GenesisProvinces
	locations: GenesisLocations
	mesh: Pick<SphereMesh, "r_xyz" | "regionArea" | "numRegions">
	sovereign: Int32Array
	urbanPopulation: Float32Array
	ruralPopulation: Float32Array
	techLevel: Float32Array
	material: Uint8Array
	settlementRegions: Int32Array | null
	planetRadiusKm: number
}

export interface Manufactures {
	goodCount: number
	marketCount: number
	categoryCount: number
	maxSlots: number
	marketCenter: Int32Array
	marketOfProvince: Int32Array
	linkOffset: Int32Array
	linkList: Int32Array
	linkDecimas: Float32Array
	price: Float32Array
	ruralRaw: Float32Array
	urbanRaw: Float32Array
	made: Float32Array
	imports: Float32Array
	exports: Float32Array
	unsold: Float32Array
	unmet: Float32Array
	inputFill: Float32Array
	flow: Float32Array
	routeOrigin: Int32Array
	routeDestination: Int32Array
	routeGood: Int32Array
	routeAmount: Float32Array
	routeHops: Uint8Array
	exportValue: Float32Array
	importValue: Float32Array
	tradeBalance: Float32Array
	need: Float32Array
	supplied: Float32Array
	tier: Uint8Array
	slotGood: Uint8Array
	slotWorkers: Float32Array
	slotOutput: Float32Array
	slotRecipe: Int8Array
	settlementLocation: Int32Array
	workforce: Float32Array
	income: Float32Array
	savings: Float32Array
	needUnits: Float32Array
	needDemand: Float32Array
	needsMet: Float32Array
	needsMetOverall: Float32Array
	ruralIncome: Float32Array
	ruralNeedUnits: Float32Array
	ruralNeedDemand: Float32Array
	locationGood: Uint8Array
	urbanRawWorkers: Float32Array
	urbanRawOutput: Float32Array
	ruralRawOutput: Float32Array
	unservedRawOutput: Float32Array
}

export interface EconomyDiagnostics {
	input: EconomyInput
	sets: ReachSets
	distances: Distances
	consumers: Consumers
	needUnits: Float64Array
	firstReference: Float64Array
	exportDemand: Float64Array
	short: Float64Array
	released: Int32Array
	added: Int32Array
	first: PassResult
	second: PassResult
}

export interface ManufacturesBuild {
	manufactures: Manufactures
	provinceMarket: Int32Array
	diagnostics: EconomyDiagnostics
}

export interface ProvinceLocationsParams {
	provinces: Pick<GenesisProvinces, "count">
	locations: Pick<GenesisLocations, "count" | "locationProvince">
}
