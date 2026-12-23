import type { SphereMesh } from "@/model/mesh/types"

export interface BreachInletsParams {
	mesh: Pick<SphereMesh, "numRegions" | "adjOffset" | "adjList">
	isLand: Uint8Array
	elevation: Float32Array
	elevationKm: Float32Array
}

export interface WaterComponents {
	label: Int32Array
	size: number[]
}

export type WaterComponentsParams = Pick<BreachInletsParams, "mesh" | "isLand">
