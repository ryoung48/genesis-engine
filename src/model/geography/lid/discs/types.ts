import type { SphereMesh } from "@/model/mesh/types"

export interface DiscCell {
	region: number
	km: number
}

export interface GatherDiscParams {
	mesh: SphereMesh
	region: number
	reachKm: number
}

export interface BumpParams {
	t: number
	at: number
	width: number
}

export interface WobbleParams {
	region: number
	km: number
	key: number
}

export type Wobble = (params: WobbleParams) => number

export interface WobbleFieldParams {
	mesh: SphereMesh
	seed: number
}
