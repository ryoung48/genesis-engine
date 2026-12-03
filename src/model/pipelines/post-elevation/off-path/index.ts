import { CYCLONES } from "@/model/climate/weather/cyclones"
import { TORNADOES } from "@/model/climate/weather/tornadoes"
import { DEPOSITS } from "@/model/geography/terrain/deposits"
import { HAZARDS } from "@/model/geography/terrain/hazards"
import { KARST_CAVES } from "@/model/geography/terrain/karst-caves"
import { SEABED } from "@/model/geography/terrain/seabed"
import { SHORE } from "@/model/geography/terrain/shore"
import type {
	OffPathInputs,
	OffPathKernelParams,
	OffPathResult,
	OffPathTerrainResult,
} from "@/model/pipelines/post-elevation/off-path/types"
import { PARALLEL } from "@/model/shared/parallel"
import { PARALLEL_CODEC } from "@/model/shared/parallel/codec"
import { TIMING } from "@/model/shared/timing"
import type { StageTiming } from "@/model/shared/timing/types"

function run({
	hazards: hazardInputs,
	terrain,
	cyclones,
	tornadoes,
}: OffPathInputs): OffPathResult {
	const timings: StageTiming[] = []
	const hazards = TIMING.measure({
		stage: "Post: hazards",
		timings,
		fn: () => HAZARDS.computeHazards(hazardInputs),
	})
	const terrainResult: OffPathTerrainResult | null = terrain
		? (() => {
				const deposits = TIMING.measure({
					stage: "Post: deposits",
					timings,
					fn: () => DEPOSITS.compute(terrain.deposits),
				})
				const shore = TIMING.measure({
					stage: "Post: shoreline",
					timings,
					fn: () =>
						SHORE.classify({ ...terrain.shore, volcano: hazards.volcano }),
				})
				const seabed = TIMING.measure({
					stage: "Post: seabed",
					timings,
					fn: () => SEABED.compute({ ...terrain.seabed, shore: shore.layers }),
				})
				const karst = TIMING.measure({
					stage: "Post: karst and caves",
					timings,
					fn: () =>
						KARST_CAVES.compute({
							...terrain.karst,
							shore: shore.layers,
							volcano: hazards.volcano,
						}),
				})
				return { deposits, shore, seabed, karst }
			})()
		: null
	const cycloneRisk = TIMING.measure({
		stage: "Post: cyclones",
		timings,
		fn: () => CYCLONES.computeCycloneRisk(cyclones),
	})
	const tornadoRisk = TIMING.measure({
		stage: "Post: tornadoes",
		timings,
		fn: () => TORNADOES.computeTornadoRisk(tornadoes),
	})
	return { hazards, terrain: terrainResult, cycloneRisk, tornadoRisk, timings }
}

function kernel(params: OffPathKernelParams): void {
	PARALLEL_CODEC.write({ output: params.output, value: run(params) })
}

function spawn(inputs: OffPathInputs) {
	return PARALLEL.spawn({ task: "offPath", run, payload: inputs })
}

export const OFF_PATH = { spawn, kernel }
