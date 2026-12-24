import type { SerializedGenesisWorld } from "@/model/worker-protocol/types"

export interface LakeSeasonShores {
	isBed: Uint8Array
	normals: Map<number, number[]>
	ringWidth: Float32Array
}

export interface LakeRing {
	ofSpacing: number
	ofLake: number
}

export interface RingedLake {
	water: number[]
	ring: LakeRing
}

export interface LakeCellsParams {
	world: SerializedGenesisWorld
	start: number
	seen: Uint8Array
}

export interface PoolCellsParams {
	world: SerializedGenesisWorld
	cells: number[]
}

export interface ShoreNormalsParams {
	world: SerializedGenesisWorld
	isWater: Uint8Array
}
