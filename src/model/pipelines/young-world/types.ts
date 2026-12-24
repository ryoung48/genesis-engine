import type { COARSE_PLATES } from "@/model/geography/tectonics/coarse-plates"
import type { Basin, Impact } from "@/model/geography/young/impacts/types"
import type { RiftBelt } from "@/model/geography/young/rift-belt/types"
import type { SphereMesh } from "@/model/mesh/types"
import type { ProgressFn } from "@/model/pipelines/generate-world/types"
import type { GenesisParams } from "@/model/pipelines/types"
import type { StageTiming } from "@/model/shared/timing/types"

export interface RunYoungPathParams {
	mesh: SphereMesh
	coarse: ReturnType<typeof COARSE_PLATES.generateCoarsePlates>
	params: GenesisParams
	pipelineTiming: StageTiming[]
	onProgress: ProgressFn | undefined
}

export interface YoungPlan {
	mesh: SphereMesh
	params: GenesisParams
	inlandKm: Float32Array
	belt: RiftBelt
	basins: Basin[]
	craters: Impact[]
}

export interface RiftBoundaryParams {
	plan: YoungPlan
	elevation: Float32Array
}

export interface ScarYoungParams {
	plan: YoungPlan
	elevation: Float32Array
	featureMask: Uint32Array
	dominantFeature: Uint8Array
	dominantMagnitude: Float32Array
}
