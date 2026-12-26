import type { SphereMesh } from "@/model/mesh/types"

export interface SiltParams {
	mesh: SphereMesh
	heightKm: Float32Array
}

export interface DrainParams extends SiltParams {
	touched: Uint8Array
	dryKm: number
}

export interface SettleParams extends DrainParams {
	landCoverage: number
	narrowShare: number
}

export interface LevelParams extends Omit<SettleParams, "touched"> {
	passes: number
}

export interface SiltOutsideParams extends SiltParams {
	isKept: (region: number) => boolean
}
