import type { GenesisDeposits } from "@/model/geography/terrain/deposits/types"
import type { GenesisLocations } from "@/model/geography/terrain/locations/types"
import type { WayOfLifeArrays } from "@/model/society/farming/types"
import type { GenesisProvinces } from "@/model/society/types"

export interface RawGoodsParams {
	provinces: Pick<GenesisProvinces, "count" | "desolate">
	locations: GenesisLocations
	// Trade goods table label each location drew.
	material: Uint8Array
	// [JUSTIFICATION] null where the world has no deposits layer (imported
	// heightmaps): ores then come from the location draw like every other good.
	deposits: GenesisDeposits | null
	numRegions: number
	techLevel: Float32Array
	leaderLevel: number
	waterAccess: Uint8Array
}

export interface Ore {
	good: number
	commodity: number
	// Byte rows of the deposit systems that count; empty for the whole commodity.
	sources: readonly { row: number; weight: number }[]
}

export interface OreAtParams {
	ore: Ore
	rows: Uint8Array
	numRegions: number
	region: number
}

export interface RawGoods {
	// Per province × good, 1 where some location yields it.
	yields: Uint8Array
	good: Int8Array
}

export interface TownGoodsParams {
	raw: RawGoods
	towns: Int32Array
	markets: Int32Array
	techLevel: Float32Array
	leaderLevel: number
	seeds: Int32Array
	r_xyz: Float32Array
}

export interface ProvinceGoodsParams extends RawGoodsParams {
	sovereign: Int32Array
	urbanPopulation: Float32Array
	markets: Int32Array
	seeds: Int32Array
	r_xyz: Float32Array
	// [JUSTIFICATION] null where the world has no farming clock: ores then wait
	// for the tech level of the province's market.
	wayOfLife: WayOfLifeArrays | null
}

export type MiningLevelParams = Pick<
	ProvinceGoodsParams,
	"markets" | "techLevel" | "leaderLevel" | "wayOfLife"
>

export interface NearestParams {
	town: number
	settled: readonly number[]
	seeds: Int32Array
	r_xyz: Float32Array
}
