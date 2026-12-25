import type { Margin } from "@/model/geography/episodic-lid/margins/types"
import type { SphereMesh } from "@/model/mesh/types"

export interface TextureLayer {
	km: number
	octaves: number
	persistence: number
}

export interface TextureParams {
	mesh: SphereMesh
	seed: number
	layer: TextureLayer
}

export interface RoughenShoreParams {
	mesh: SphereMesh
	seed: number
	rough: number
	margins: Margin[]
	inlandKm: Float32Array
}
