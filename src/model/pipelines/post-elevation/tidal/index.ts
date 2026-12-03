import { TIDAL_MAP } from "@/model/climate/ocean/tides/tidal-map"
import { TIDAL_SCHEDULE } from "@/model/climate/ocean/tides/tidal-schedule"
import type {
	TidalInputs,
	TidalKernelParams,
	TidalResult,
} from "@/model/pipelines/post-elevation/tidal/types"
import { PARALLEL } from "@/model/shared/parallel"
import { PARALLEL_CODEC } from "@/model/shared/parallel/codec"

function run({ schedule, map }: TidalInputs): TidalResult {
	const tidalSchedule = TIDAL_SCHEDULE.computeTidalSchedule(schedule)
	return {
		tidalSchedule,
		tidalRange: TIDAL_MAP.computeSpringTideMap({
			...map,
			schedule: tidalSchedule,
		}),
	}
}

function kernel(params: TidalKernelParams): void {
	PARALLEL_CODEC.write({ output: params.output, value: run(params) })
}

function spawn(inputs: TidalInputs) {
	return PARALLEL.spawn({ task: "tidal", run, payload: inputs })
}

export const TIDAL = { spawn, kernel }
