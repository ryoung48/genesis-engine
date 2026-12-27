import type { HeatPipeGround } from "@/model/geography/heat-pipe/ground/types"
import type { Vent } from "@/model/geography/heat-pipe/hotspots/types"
import type { SimSpace } from "@/model/geography/tectonics/sim-mesh/types"
import type { SphereMesh } from "@/model/mesh/types"
import type { ProgressFn } from "@/model/pipelines/generate-world/types"
import type { ScarLidParams } from "@/model/pipelines/lid-world/types"
import type { GenesisParams } from "@/model/pipelines/types"
import type { StageTiming } from "@/model/shared/timing/types"

export interface RunHeatPipePathParams {
	mesh: SphereMesh
	params: GenesisParams
	pipelineTiming: StageTiming[]
	onProgress: ProgressFn | undefined
}

export interface HeatPipePlan {
	mesh: SphereMesh
	params: GenesisParams
	ground: HeatPipeGround
}

export interface ScarHeatPipeParams extends HeatPipePlan, ScarLidParams {}

export interface HeatPipeSitesParams {
	space: SimSpace
	seed: number
	vents: Vent[]
}
