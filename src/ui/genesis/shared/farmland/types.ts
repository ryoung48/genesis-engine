import type { SerializedGenesisWorld } from "@/model/worker-protocol/types"
import type { TerrainIconSource } from "@/ui/genesis/shared/terrain-icons/types"

export interface FarmTowns {
	/** Unit vector of each large town. */
	xyz: Float32Array
	/** How far each town's fields spread, in radians. */
	reach: Float32Array
}

export interface FarmTownsParams {
	world: SerializedGenesisWorld
}

export interface FarmFieldsParams {
	source: TerrainIconSource
	towns: FarmTowns
}

export interface NearestRegionParams {
	mesh: TerrainIconSource["world"]["mesh"]
	xyz: ArrayLike<number>
	from: number
}

export interface FarmRegionsParams {
	source: TerrainIconSource
	town: number
	xyz: ArrayLike<number>
	reach: number
}

export interface SameTownsParams {
	a: FarmTowns | null
	b: FarmTowns | null
}
