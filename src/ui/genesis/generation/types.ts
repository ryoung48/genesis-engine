import type { HistoryRecord } from "@/model/history/record/types"
import type { GenesisParams } from "@/model/pipelines/types"
import type {
	GenesisWorkerResponse,
	SerializedGenesisWorld,
} from "@/model/worker-protocol/types"
import type { GenerationRequest } from "@/ui/genesis/generation/progress/types"
import type { PreparedGeometry } from "@/ui/genesis/renderer/geometry-preparation/types"
import type { ReligionMapMode } from "@/ui/genesis/shared/map-modes"

export interface HistoryTimelineInput {
	world: SerializedGenesisWorld | null
	religionMode: ReligionMapMode
	record: HistoryRecord | null
}

export interface EarthTimelineInput {
	provinces: SerializedGenesisWorld["provinces"] | null | undefined
	isEarthImport: boolean
}

export interface GenerationCallbacks {
	setGenerating: (v: boolean) => void
	setGenerationProgress: (v: number | ((current: number) => number)) => void
	setGenerationLabel: (v: string) => void
	setSeed: (v: number) => void
	setWorld: (v: SerializedGenesisWorld | null) => void
	onTerrainPreview: (geometry: PreparedGeometry | null) => void
	workerRef: React.MutableRefObject<Worker | null>
	onHistoryRecord: (record: HistoryRecord | null) => void
	previousParams: () => GenesisParams | null
	onGenerationComplete?: () => void
	onPathfindResult?: (result: {
		pathRegions: Int32Array
		distanceKm: number
		landKm: number
		seaKm: number
		travelDays: number
		reachable: boolean
	}) => void
}

export type GenerationParams = GenesisParams

export interface GenerateWorldParams {
	overrideSeed: number
	overrides: Partial<GenerationParams> | undefined
	currentParams: GenerationParams
	callbacks: GenerationCallbacks
}
export interface GenerateOverrideParams {
	seed: number
	overrides: Partial<GenerationParams> | undefined
}

export interface RetimeOnlyParams {
	previous: GenesisParams | null
	next: GenesisParams
}

export interface CreateWorkerParams {
	callbacks: GenerationCallbacks
	onDone: (message: Extract<GenesisWorkerResponse, { type: "done" }>) => void
	failLabel: string
	request: GenerationRequest
	reuse: boolean
}
