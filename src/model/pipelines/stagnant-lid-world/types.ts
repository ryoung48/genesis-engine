import type { CrackPoint } from "@/model/geography/stagnant-lid/cracks/types"
import type { Ground } from "@/model/geography/stagnant-lid/ground/types"
import type { Impact } from "@/model/geography/young/impacts/types"
import type { SphereMesh } from "@/model/mesh/types"
import type { ProgressFn } from "@/model/pipelines/generate-world/types"
import type { ScarLidParams } from "@/model/pipelines/lid-world/types"
import type { GenesisParams } from "@/model/pipelines/types"
import type { StageTiming } from "@/model/shared/timing/types"

export interface RunStagnantLidPathParams {
	mesh: SphereMesh
	params: GenesisParams
	pipelineTiming: StageTiming[]
	onProgress: ProgressFn | undefined
}

export interface StagnantLidPlan {
	mesh: SphereMesh
	params: GenesisParams
	ground: Ground
	cracks: CrackPoint[]
	craters: Impact[]
}

export interface ScarStagnantLidParams extends ScarLidParams {
	plan: StagnantLidPlan
}

export interface SiltParams {
	mesh: SphereMesh
	heightKm: Float32Array
}

export interface SettleParams extends DrainParams {
	landCoverage: number
}

export interface PlanStagnantCratersParams {
	mesh: SphereMesh
	seed: number
	ground: Ground
}

export interface DrainParams extends SiltParams {
	touched: Uint8Array
}
