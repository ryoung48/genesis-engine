/// <reference lib="webworker" />

import { TERRAIN_PROCESSING } from "@/model/pipelines/terrain-processing"
import type { TerrainProcessingInput } from "@/model/pipelines/terrain-processing/types"
import type {
	TerrainWorkerMessage,
	TerrainWorkerResponse,
} from "@/model/pipelines/terrain-processing/worker/types"

declare const self: DedicatedWorkerGlobalScope

self.onmessage = (event: MessageEvent<TerrainProcessingInput>) => {
	try {
		self.postMessage({ type: "started" } satisfies TerrainWorkerMessage)
		const result = TERRAIN_PROCESSING.compute(event.data)
		const { erosion } = result
		self.postMessage(
			{ type: "ready", result } satisfies TerrainWorkerResponse,
			[
				result.elevation.buffer,
				erosion.sedimentElev.buffer,
				erosion.morainesElev.buffer,
				erosion.glaciated.buffer,
				erosion.pastIce.buffer,
			],
		)
	} catch (error) {
		self.postMessage({
			type: "error",
			message: error instanceof Error ? error.message : String(error),
		} satisfies TerrainWorkerResponse)
	}
}
