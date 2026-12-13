import type { GenesisLocations } from "@/model/geography/terrain/locations/types"
import type { GenesisProvinces } from "@/model/society/types"

export interface RawOption {
	good: number
	location: number
	capOutput: number
	outputPerWorker: number
}

export interface EconomyInput {
	goodCount: number
	marketCount: number
	linkOffset: Int32Array
	linkList: Int32Array
	marketTechLevel: Float32Array
	marketCoastal: Uint8Array
	marketSettlementOffset: Int32Array
	marketSettlementList: Int32Array
	settlementProvince: Int32Array
	settlementMarket: Int32Array
	settlementSlots: Uint8Array
	settlementMadeWorkers: Float64Array
	settlementPoints: Float64Array
	settlementTechLevel: Float32Array
	settlementProductivity: Float64Array
	settlementCoastal: Uint8Array
	rawOptionOffset: Int32Array
	rawOptions: RawOption[]
	rawOutput: Float64Array
	ruralProvince: Int32Array
	ruralMarket: Int32Array
	ruralPoints: Float64Array
	ruralProductivity: Float64Array
	ruralTechLevel: Float32Array
	ruralLocationOffset: Int32Array
	ruralLocationGood: Int32Array
	ruralLocationOutput: Float64Array
	ruralRaw: Float64Array
	urbanRaw: Float64Array
}

export interface ProvinceLocationIndex {
	offset: Int32Array
	list: Int32Array
}

export interface RawParams {
	provinces: GenesisProvinces
	locations: GenesisLocations
	locationIndex: ProvinceLocationIndex
	marketOfProvince: Int32Array
	marketCount: number
	linkOffset: Int32Array
	linkList: Int32Array
	urbanPopulation: Float32Array
	ruralPopulation: Float32Array
	techLevel: Float32Array
	material: Uint8Array
	settlementRegions: Int32Array | null
}

export interface RawProduction {
	input: EconomyInput
	locationGood: Uint8Array
	ruralRawOutput: Float32Array
	unservedRawOutput: Float32Array
	urbanRawWorkers: Float32Array
	urbanRawOutput: Float32Array
	tier: Uint8Array
	settlementLocation: Int32Array
	workforce: Float32Array
}

export interface TownLocationParams {
	province: number
	settlementRegions: Int32Array | null
	locations: GenesisLocations
	locationIndex: ProvinceLocationIndex
}

export interface ReachSets {
	reach: Uint8Array
	candidate: Uint8Array
}

export interface Slots {
	good: Int32Array
	recipe: Int32Array
	workers: Float64Array
	potential: Float64Array
	output: Float64Array
}

export interface ReachableParams {
	input: EconomyInput
}

export interface UsableParams {
	good: number
	ready: Uint8Array
	techLevel: number
	coastal: boolean
}

export interface BestRecipe {
	recipe: number
	cost: number
}

export interface BestRecipeParams extends UsableParams {
	price: Float64Array
	base: number
}

export interface MadeCapacityParams {
	input: EconomyInput
	sets: ReachSets
}

export interface BestGoodParams {
	table: TownTables
	demand: Float64Array
	planned: Float64Array
	owned: Uint8Array
	offset: number
}

export interface MarketTownsParams {
	input: EconomyInput
	market: number
}

export interface SetSlotParams {
	slots: Slots
	slot: number
	good: number
	recipe: number
	workers: number
	table: TownTables
}

export interface AdjustSlotsParams {
	input: EconomyInput
	sets: ReachSets
	price: Float64Array
	previous: Slots
	glut: Float64Array
	short: Float64Array
}

export interface AdjustedSlots {
	slots: Slots
	released: Int32Array
	added: Int32Array
}

export interface FillSlotsParams {
	input: EconomyInput
	sets: ReachSets
	price: Float64Array
	reference: Float64Array
}

export interface DerivedParams {
	input: EconomyInput
	sets: ReachSets
	price: Float64Array
	need: Float64Array
}

export interface IngredientDemandParams {
	input: EconomyInput
	slots: Slots
}

export interface CapByInputsParams {
	input: EconomyInput
	slots: Slots
	good: number
	fill: Float64Array
	made: Float64Array
	used: Float64Array
}

export interface IncomeParams {
	input: EconomyInput
	slots: Slots
	price: Float64Array
}

export interface RuralIncomeParams {
	input: EconomyInput
	price: Float64Array
}

export interface ExportDemandParams {
	marketCount: number
	unmet: Float64Array
	candidate: Uint8Array
	distance: Float64Array
	reachDecimas: Float64Array
}

export interface TownTablesParams {
	input: EconomyInput
	town: number
	sets: ReachSets
	price: Float64Array
}

export interface TownTables {
	recipe: Int32Array
	margin: Float64Array
	perWorker: Float64Array
}
