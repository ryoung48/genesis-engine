import type { SquishyGround } from "@/model/geography/squishy-lid/ground/types"
import type { SphereMesh } from "@/model/mesh/types"
import type { ProgressFn } from "@/model/pipelines/generate-world/types"
import type { ScarLidParams } from "@/model/pipelines/lid-world/types"
import type { GenesisParams } from "@/model/pipelines/types"
import type { StageTiming } from "@/model/shared/timing/types"

export interface RunSquishyLidPathParams {
	mesh: SphereMesh
	params: GenesisParams
	pipelineTiming: StageTiming[]
	onProgress: ProgressFn | undefined
}

export interface SquishyLidPlan {
	mesh: SphereMesh
	params: GenesisParams
	ground: SquishyGround
}

export interface ScarSquishyLidParams extends ScarLidParams {
	plan: SquishyLidPlan
}
