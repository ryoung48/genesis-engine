import type { SphereMesh } from "@/model/mesh/types"

export interface RiverVertexParams {
	mesh: Pick<SphereMesh, "r_xyz">
	region: number
	flow: number
	elevation: Float32Array
	regime: number
}
