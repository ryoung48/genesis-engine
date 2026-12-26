import type { DeformableGround } from "@/model/geography/deformable-lid/ground/types"
import type { SphereMesh } from "@/model/mesh/types"
import type { ProgressFn } from "@/model/pipelines/generate-world/types"
import type { ScarLidParams } from "@/model/pipelines/lid-world/types"
import type { GenesisParams } from "@/model/pipelines/types"
import type { StageTiming } from "@/model/shared/timing/types"

export interface RunDeformableLidPathParams {
	mesh: SphereMesh
	params: GenesisParams
	pipelineTiming: StageTiming[]
	onProgress: ProgressFn | undefined
}

export interface DeformableLidPlan {
	mesh: SphereMesh
	params: GenesisParams
	ground: DeformableGround
}

export interface ScarDeformableLidParams extends ScarLidParams {
	plan: DeformableLidPlan
}

export interface FoldBoundaryParams {
	plan: DeformableLidPlan
	elevation: Float32Array
}
