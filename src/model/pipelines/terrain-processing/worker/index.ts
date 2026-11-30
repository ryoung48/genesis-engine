import type { TerrainProcessingInput } from "@/model/pipelines/terrain-processing/types"
import type {
	TerrainProcessingWorker,
	TerrainWorkerMessage,
	TerrainWorkerResponse,
} from "@/model/pipelines/terrain-processing/worker/types"

function create(): TerrainProcessingWorker {
	const worker = new Worker(new URL("./terrain.worker.ts", import.meta.url), {
		type: "module",
	})
	let dispatched = false
	let settled = false
	let resolveStarted: () => void = () => undefined
	const started = new Promise<void>((resolve) => {
		resolveStarted = resolve
	})
	let resolveResult: (response: TerrainWorkerResponse) => void = () => undefined
	const result = new Promise<TerrainWorkerResponse>((resolve) => {
		resolveResult = resolve
	})
	function settle(response: TerrainWorkerResponse): void {
		if (settled) return
		settled = true
		worker.terminate()
		resolveStarted()
		resolveResult(response)
	}
	worker.onmessage = (event: MessageEvent<TerrainWorkerMessage>) => {
		if (event.data.type === "started") resolveStarted()
		else settle(event.data)
	}
	worker.onerror = (event) =>
		settle({
			type: "error",
			message: event.message || "Terrain processing worker crashed",
		})
	worker.onmessageerror = () =>
		settle({
			type: "error",
			message: "Terrain processing response could not be read",
		})
	function start(input: TerrainProcessingInput): void {
		if (dispatched || settled) return
		dispatched = true
		try {
			const { mesh, params, elevation } = input
			worker.postMessage({
				mesh: {
					numRegions: mesh.numRegions,
					r_xyz: mesh.r_xyz,
					adjOffset: mesh.adjOffset,
					adjList: mesh.adjList,
					neighborDist: mesh.neighborDist,
				},
				elevation,
				params: {
					seed: params.seed,
					terrainWarp: params.terrainWarp,
					smoothing: params.smoothing,
					hydraulicErosion: params.hydraulicErosion,
					thermalErosion: params.thermalErosion,
					glacialErosion: params.glacialErosion,
					ridgeSharpening: params.ridgeSharpening,
				},
			} satisfies TerrainProcessingInput)
		} catch (error) {
			settle({
				type: "error",
				message: error instanceof Error ? error.message : String(error),
			})
		}
	}
	function cancel(): void {
		settle({ type: "error", message: "Terrain processing cancelled" })
	}
	return { start, started, result, cancel }
}

export const TERRAIN_PROCESSING_WORKER = { create }
