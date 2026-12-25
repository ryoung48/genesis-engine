import type { SerializedGenesisWorld } from "@/model/worker-protocol/types"

export interface BlurParams {
	mesh: SerializedGenesisWorld["mesh"]
	values: Float32Array
	passes: number
}
