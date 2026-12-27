import type * as THREE from "three"
import type { SphereMesh } from "@/model/mesh/types"
import type { SerializedGenesisWorld } from "@/model/worker-protocol/types"

export type AverageTriangleValuesInput = {
	mesh: Pick<SphereMesh, "numTriangles" | "s_begin_r">
	values: Float32Array
}

export interface CenterCornersParams {
	mesh: THREE.Mesh
	world: SerializedGenesisWorld
}

export interface CornerValuesParams extends CenterCornersParams {
	regions: Float32Array
	triangles: Float32Array
	/** A region holding this value gives it to every corner of its faces. */
	skip: number
}
