import type { RidgeOnlyGround } from "@/model/geography/ridge-only/ground/types"
import type { SphereMesh } from "@/model/mesh/types"
import type { ProgressFn } from "@/model/pipelines/generate-world/types"
import type { ScarLidParams } from "@/model/pipelines/lid-world/types"
import type { GenesisParams } from "@/model/pipelines/types"
import type { StageTiming } from "@/model/shared/timing/types"

export interface RunRidgeOnlyPathParams {
	mesh: SphereMesh
	params: GenesisParams
	pipelineTiming: StageTiming[]
	onProgress: ProgressFn | undefined
}

export interface ScarRidgeOnlyParams extends ScarLidParams {
	mesh: SphereMesh
	params: GenesisParams
	ground: RidgeOnlyGround
}

export interface FeatureAtParams {
	ground: RidgeOnlyGround
	region: number
	land: boolean
}

export interface RegionFeature {
	feature: number
	magnitude: number
}
