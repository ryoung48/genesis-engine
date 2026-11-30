import type {
	ErosionMesh,
	ErosionRecord,
} from "@/model/geography/terrain/erosion/types"
import type { GenesisParams } from "@/model/pipelines/types"
import type { StageTiming } from "@/model/shared/timing/types"

export interface TerrainProcessingInput {
	mesh: ErosionMesh
	elevation: Float32Array
	params: Pick<
		GenesisParams,
		| "seed"
		| "terrainWarp"
		| "smoothing"
		| "hydraulicErosion"
		| "thermalErosion"
		| "glacialErosion"
		| "ridgeSharpening"
	>
}

export interface TerrainProcessingResult {
	elevation: Float32Array
	erosion: ErosionRecord
	timing: StageTiming
}
