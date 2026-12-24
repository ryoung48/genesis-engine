import type { Corona } from "@/model/geography/drip-plume/coronae/types"
import type { Uplands } from "@/model/geography/drip-plume/uplands/types"
import type { Impact } from "@/model/geography/young/impacts/types"
import type { SphereMesh } from "@/model/mesh/types"
import type { ProgressFn } from "@/model/pipelines/generate-world/types"
import type { ScarLidParams } from "@/model/pipelines/lid-world/types"
import type { GenesisParams } from "@/model/pipelines/types"
import type { StageTiming } from "@/model/shared/timing/types"

export interface RunDripPlumePathParams {
	mesh: SphereMesh
	params: GenesisParams
	pipelineTiming: StageTiming[]
	onProgress: ProgressFn | undefined
}

export interface DripPlumePlan {
	mesh: SphereMesh
	params: GenesisParams
	uplands: Uplands
	coronae: Corona[]
	craters: Impact[]
}

export interface ScarDripPlumeParams extends ScarLidParams {
	plan: DripPlumePlan
}
