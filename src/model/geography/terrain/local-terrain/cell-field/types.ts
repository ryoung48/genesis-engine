import type { SphereMesh } from "@/model/mesh/types"

export interface CellFieldParams {
	mesh: Pick<SphereMesh, "numRegions" | "r_xyz" | "adjOffset" | "adjList">
	values: Float32Array
	// 1 for the cells that take part
	include: Uint8Array
	reach: number
	rounds: number
}
