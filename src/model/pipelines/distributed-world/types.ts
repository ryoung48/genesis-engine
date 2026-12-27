import type { DistributedGround } from "@/model/geography/distributed/ground/types"
import type { SphereMesh } from "@/model/mesh/types"
import type { ProgressFn } from "@/model/pipelines/generate-world/types"
import type { ScarLidParams } from "@/model/pipelines/lid-world/types"
import type { GenesisParams } from "@/model/pipelines/types"
import type { StageTiming } from "@/model/shared/timing/types"

export interface RunDistributedPathParams {
	mesh: SphereMesh
	params: GenesisParams
	pipelineTiming: StageTiming[]
	onProgress: ProgressFn | undefined
}

export interface ScarDistributedParams extends ScarLidParams {
	mesh: SphereMesh
	params: GenesisParams
	ground: DistributedGround
}

export interface FeatureAtParams {
	ground: DistributedGround
	region: number
	heightKm: number
}

export interface RegionFeature {
	feature: number
	magnitude: number
}
