import type {
	TerrainProcessingInput,
	TerrainProcessingResult,
} from "@/model/pipelines/terrain-processing/types"

export type TerrainWorkerResponse =
	| { type: "ready"; result: TerrainProcessingResult }
	| { type: "error"; message: string }

export type TerrainWorkerMessage = TerrainWorkerResponse | { type: "started" }

export interface TerrainProcessingWorker {
	start: (input: TerrainProcessingInput) => void
	started: Promise<void>
	result: Promise<TerrainWorkerResponse>
	cancel: () => void
}
