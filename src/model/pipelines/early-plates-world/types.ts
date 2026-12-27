import type { EarlyGround } from "@/model/geography/early-plates/ground/types"
import type { SphereMesh } from "@/model/mesh/types"
import type { ProgressFn } from "@/model/pipelines/generate-world/types"
import type { ScarLidParams } from "@/model/pipelines/lid-world/types"
import type { GenesisParams } from "@/model/pipelines/types"
import type { StageTiming } from "@/model/shared/timing/types"

export interface RunEarlyPlatesPathParams {
	mesh: SphereMesh
	params: GenesisParams
	pipelineTiming: StageTiming[]
	onProgress: ProgressFn | undefined
}

export interface ScarEarlyPlatesParams extends ScarLidParams {
	mesh: SphereMesh
	params: GenesisParams
	ground: EarlyGround
}

export interface FeatureAtParams {
	ground: EarlyGround
	region: number
	heightKm: number
}

export interface RegionFeature {
	feature: number
	magnitude: number
}
