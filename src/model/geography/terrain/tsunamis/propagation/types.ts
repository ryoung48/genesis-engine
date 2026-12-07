import type { TsunamiSource } from "@/model/geography/terrain/tsunamis/source/types"
import type { SphereMesh } from "@/model/mesh/types"

export interface WaveWorkspace {
	timeS: Float64Array
	pathKm: Float64Array
}

export interface SweepParams {
	mesh: SphereMesh
	depthM: Float32Array
	speedMs: Float64Array
	openWater: Uint8Array
	sources: number[]
	source: TsunamiSource
	sourceDepthM: number
	planetRadiusKm: number
	workspace: WaveWorkspace
}

export interface WaveField {
	regions: number[]
	arrivalS: number[]
	amplitudeM: number[]
}
