import type { SluggishGround } from "@/model/geography/sluggish-lid/ground/types"
import type { SluggishPlates } from "@/model/geography/sluggish-lid/plates/types"
import type { SphereMesh } from "@/model/mesh/types"
import type { ProgressFn } from "@/model/pipelines/generate-world/types"
import type { ScarLidParams } from "@/model/pipelines/lid-world/types"
import type { GenesisParams } from "@/model/pipelines/types"
import type { StageTiming } from "@/model/shared/timing/types"

export interface RunSluggishLidPathParams {
	mesh: SphereMesh
	params: GenesisParams
	pipelineTiming: StageTiming[]
	onProgress: ProgressFn | undefined
}

export interface SluggishLidPlan {
	mesh: SphereMesh
	params: GenesisParams
	ground: SluggishGround
	edges: SluggishPlates
}

export interface ScarSluggishLidParams extends ScarLidParams {
	plan: SluggishLidPlan
}

export interface SluggishBoundaryParams {
	plan: SluggishLidPlan
	elevation: Float32Array
}

export interface FeatureAtParams {
	ground: SluggishGround
	region: number
	land: boolean
}

export interface RegionFeature {
	feature: number
	magnitude: number
}
