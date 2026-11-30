import { EROSION } from "@/model/geography/terrain/erosion"
import type {
	TerrainProcessingInput,
	TerrainProcessingResult,
} from "@/model/pipelines/terrain-processing/types"
import { TIMING } from "@/model/shared/timing"
import type { StageTiming } from "@/model/shared/timing/types"

function compute({
	mesh,
	elevation,
	params,
}: TerrainProcessingInput): TerrainProcessingResult {
	const pipelineTiming: StageTiming[] = []
	const postTiming: StageTiming[] = []
	let erosion = EROSION.emptyRecord(mesh.numRegions)

	// 12. Terrain post-processing (genesis order)
	TIMING.measure({
		stage: "post",
		timings: pipelineTiming,
		fn: () => {
			// Terrain warp — first, before ocean detection or smoothing
			if (params.terrainWarp > 0) {
				const postStageStart = performance.now()
				EROSION.warpTerrain({
					mesh,
					elev: elevation,
					seed: params.seed,
					strength: params.terrainWarp,
				})
				TIMING.record({
					stage: `Terrain warp (strength=${params.terrainWarp.toFixed(2)})`,
					timings: postTiming,
					startedAt: postStageStart,
				})
			}

			// Build ocean mask from current elevation (after warp)
			const ocean = new Uint8Array(mesh.numRegions)
			for (let r = 0; r < mesh.numRegions; r++) {
				if (elevation[r] <= 0) ocean[r] = 1
			}

			// Bilateral smoothing
			if (params.smoothing > 0) {
				const smoothIters = Math.round(1 + params.smoothing * 4)
				const smoothStr = 0.2 + params.smoothing * 0.5
				const postStageStart = performance.now()
				EROSION.smoothElevation({
					mesh,
					elev: elevation,
					r_isOcean: ocean,
					iterations: smoothIters,
					strength: smoothStr,
				})
				TIMING.record({
					stage: `Smoothing (${smoothIters} iters, str=${smoothStr.toFixed(2)})`,
					timings: postTiming,
					startedAt: postStageStart,
				})
			}

			// Composite erosion (hydraulic + thermal + glacial interleaved)
			const gIters = Math.round(params.glacialErosion * 10)
			if (
				params.hydraulicErosion > 0 ||
				params.thermalErosion > 0 ||
				gIters > 0
			) {
				const hIters = Math.round(params.hydraulicErosion * 20)
				const hK = params.hydraulicErosion * 0.0006
				const tIters = Math.round(params.thermalErosion * 10)
				const talusSlope = 1.2 - params.thermalErosion * 0.4
				const kThermal = params.thermalErosion * 0.15
				const postStageStart = performance.now()
				erosion = EROSION.erodeComposite({
					mesh,
					elev: elevation,
					r_isOcean: ocean,
					hIters,
					K: hK,
					m: 0.5,
					dt: 1.0,
					tIters,
					talusSlope,
					kThermal,
					gIters,
					glacialStrength: params.glacialErosion,
				})
				TIMING.record({
					stage: `Erosion composite (h=${hIters}, t=${tIters}, g=${gIters})`,
					timings: postTiming,
					startedAt: postStageStart,
				})
			}

			// Ridge sharpening
			if (params.ridgeSharpening > 0) {
				const rsIters = Math.round(1 + params.ridgeSharpening * 3)
				const rsStr = params.ridgeSharpening * 0.08
				const postStageStart = performance.now()
				EROSION.sharpenRidges({
					mesh,
					elev: elevation,
					r_isOcean: ocean,
					iterations: rsIters,
					strength: rsStr,
				})
				TIMING.record({
					stage: `Ridge sharpening (${rsIters} iters)`,
					timings: postTiming,
					startedAt: postStageStart,
				})
			}

			// Always-on soil creep
			const postStageStart = performance.now()
			EROSION.applySoilCreep({
				mesh,
				elev: elevation,
				r_isOcean: ocean,
				iterations: 3,
				strength: 0.1125,
			})
			TIMING.record({
				stage: "Soil creep (3 iters)",
				timings: postTiming,
				startedAt: postStageStart,
			})
		},
	})

	TIMING.attach({
		timings: pipelineTiming,
		stage: "post",
		children: postTiming,
	})
	return { elevation, erosion, timing: pipelineTiming[0] }
}

export const TERRAIN_PROCESSING = { compute }
