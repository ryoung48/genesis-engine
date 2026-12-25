import type { EpisodicGround } from "@/model/geography/episodic-lid/ground/types"
import type { SphereMesh } from "@/model/mesh/types"
import type { ProgressFn } from "@/model/pipelines/generate-world/types"
import type { ScarLidParams } from "@/model/pipelines/lid-world/types"
import type { GenesisParams } from "@/model/pipelines/types"
import type { StageTiming } from "@/model/shared/timing/types"

export interface RunEpisodicLidPathParams {
	mesh: SphereMesh
	params: GenesisParams
	pipelineTiming: StageTiming[]
	onProgress: ProgressFn | undefined
}

export interface EpisodicLidPlan {
	mesh: SphereMesh
	params: GenesisParams
	ground: EpisodicGround
}

export interface ScarEpisodicLidParams extends ScarLidParams {
	plan: EpisodicLidPlan
}

export interface EpisodicBoundaryParams {
	plan: EpisodicLidPlan
	elevation: Float32Array
}

export interface FeatureAtParams {
	ground: EpisodicGround
	region: number
	land: boolean
}

export interface RegionFeature {
	feature: number
	magnitude: number
}
