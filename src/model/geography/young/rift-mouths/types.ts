import type {
	RaisedRift,
	RiftBelt,
} from "@/model/geography/young/rift-belt/types"
import type { SphereMesh } from "@/model/mesh/types"

export interface OpenRiftParams {
	mesh: SphereMesh
	belt: RiftBelt
	raised: RaisedRift
	seed: number
	eroded: Float32Array
	cratered: Uint8Array
	heightKm: Float32Array
}

export interface WaterParams {
	mesh: SphereMesh
	heightKm: Float32Array
}

export interface Water {
	label: Int32Array
	cells: number[][]
	leastSea: number
}

export type DrainCutOffParams = Pick<
	OpenRiftParams,
	"mesh" | "raised" | "cratered" | "heightKm"
>
