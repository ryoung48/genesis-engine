import type { GenesisDeposits } from "@/model/geography/terrain/deposits/types"
import type { GenesisLocations } from "@/model/geography/terrain/locations/types"
import type { WayOfLifeArrays } from "@/model/society/farming/types"
import type { GenesisProvinces } from "@/model/society/types"

export interface RawGoodsParams {
	provinces: Pick<GenesisProvinces, "count" | "desolate" | "seeds">
	locations: GenesisLocations
	// Trade goods table label each location drew.
	material: Uint8Array
	// [JUSTIFICATION] null where the world has no deposits layer (imported
	// heightmaps): ores then come from the location draw like every other good.
	deposits: GenesisDeposits | null
	numRegions: number
	techLevel: Float32Array
	leaderLevel: number
}

export interface RawGoods {
	// Per location × good, 1 where the location yields it.
	yields: Uint8Array
	good: Int8Array
}

// A town that makes crafts, and the locations it makes them in, its own first.
export interface CraftTown {
	province: number
	sites: readonly number[]
	crafts: number[]
}

export interface CraftTownsParams extends LocationGoodsParams {
	byProvince: readonly number[][]
}

export interface CraftsParams {
	raw: RawGoods
	towns: readonly CraftTown[]
	locationProvince: Int32Array
	markets: Int32Array
	waterAccess: Uint8Array
	urbanPopulation: Float32Array
	techLevel: Float32Array
	leaderLevel: number
	near: readonly CraftTown[][]
}

export interface LocationGoodsParams extends RawGoodsParams {
	sovereign: Int32Array
	urbanPopulation: Float32Array
	population: Float32Array
	waterAccess: Uint8Array
	markets: Int32Array
	// Region each province's town stands in, -1 for none.
	settlementRegions: Int32Array
	r_xyz: Float32Array
	// [JUSTIFICATION] null where the world has no farming clock: ores then wait
	// for the tech level of the province's market.
	wayOfLife: WayOfLifeArrays | null
}

export type MiningLevelParams = Pick<
	LocationGoodsParams,
	"markets" | "techLevel" | "leaderLevel" | "wayOfLife"
>

export interface NearestTownsParams {
	towns: readonly CraftTown[]
	seeds: Int32Array
	r_xyz: Float32Array
}

export interface SharesParams {
	good: Int8Array
	byProvince: readonly number[][]
	size: Int32Array
	population: Float32Array
	urbanPopulation: Float32Array
}

export interface LocationGoods {
	// Good each location makes, -1 on land nobody can live on.
	good: Int8Array
	// Per province × good, the part of its people who make it.
	shares: Float32Array
}
