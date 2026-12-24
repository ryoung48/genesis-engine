import type { COARSE_PLATES } from "@/model/geography/tectonics/coarse-plates"
import type { GeologicRecord } from "@/model/geography/tectonics/geologic-record/types"
import type {
	BoundaryInfo,
	DistanceFields,
	GenesisTerrainFeatures,
	TectonicPlate,
} from "@/model/geography/tectonics/types"
import type { ArcCrustRun } from "@/model/geography/terrain/arc-crust/types"
import type { StampedCrater } from "@/model/geography/terrain/craters/types"
import type { SphereMesh } from "@/model/mesh/types"
import type { PresentTectonics } from "@/model/pipelines/present-tectonics/types"
import type {
	TerrainProcessingInput,
	TerrainProcessingResult,
} from "@/model/pipelines/terrain-processing/types"
import type {
	GenesisParams,
	GenesisWorld,
	TerrainSnapshot,
} from "@/model/pipelines/types"
import type { StageTiming } from "@/model/shared/timing/types"
import type { RouteStart } from "@/model/society/infrastructure/trade/routing/types"

export interface TectonicPathResult {
	elevation: Float32Array
	terrainFeatures: GenesisTerrainFeatures | undefined
	boundary: BoundaryInfo
	distFields: DistanceFields
	arcRun: ArcCrustRun | undefined
	plates: TectonicPlate[]
	plateAssignment: Int32Array
	quakeShare: number
	prepareTectonics: () => PresentTectonics
	scar: (elevation: Float32Array) => StampedCrater[]
	recordGeology: (params: RecordGeologyParams) => GeologicRecord
}

export interface RecordGeologyParams {
	present: PresentTectonics
	land: Uint8Array
}

export interface GenerationPreparation {
	terrain: TerrainProcessingInput
	prepareTectonics: () => PresentTectonics
	timings: StageTiming[]
}

export interface PreparedGeneration {
	terrain: TerrainProcessingResult
	presentTectonics: PresentTectonics
}

export type GenerationSteps = Generator<
	GenerationPreparation,
	GenesisWorld,
	PreparedGeneration
>

export interface FinishGenerationParams {
	steps: GenerationSteps
	prepared: PreparedGeneration
}

export type ProgressFn = (label: string, pct?: number) => void

export interface ApplyPeakCompressionParams {
	elev: Float32Array
	N: number
}

export interface SummarizeHotspotExposureParams {
	hotspot: Float32Array
	beforeFloodLand: Uint8Array
	finalLand: Uint8Array
}

export interface GenerateGenesisWorldParams {
	params: GenesisParams
	onProgress?: ProgressFn
	// [JUSTIFICATION] Headless generation does not prepare a browser terrain preview.
	onTerrainReady?: (terrain: TerrainSnapshot) => void
	// [JUSTIFICATION] Only a caller that starts a history from the world keeps the state.
	onRoutesReady?: (start: RouteStart) => void
}

export interface RunMaturePathParams {
	mesh: SphereMesh
	coarse: ReturnType<typeof COARSE_PLATES.generateCoarsePlates>
	params: GenesisParams
	pipelineTiming: StageTiming[]
	elevationTiming: StageTiming[]
	onProgress: ProgressFn | undefined
}
