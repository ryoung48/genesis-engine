import type { TIDAL_MAP } from "@/model/climate/ocean/tides/tidal-map"
import type { TIDAL_SCHEDULE } from "@/model/climate/ocean/tides/tidal-schedule"

type ScheduleParams = Parameters<typeof TIDAL_SCHEDULE.computeTidalSchedule>[0]
type MapParams = Parameters<typeof TIDAL_MAP.computeSpringTideMap>[0]

export interface TidalInputs {
	schedule: ScheduleParams
	map: Omit<MapParams, "schedule">
}

export interface TidalResult {
	tidalSchedule: ReturnType<typeof TIDAL_SCHEDULE.computeTidalSchedule>
	tidalRange: ReturnType<typeof TIDAL_MAP.computeSpringTideMap>
}

export interface TidalKernelParams extends TidalInputs {
	output: SharedArrayBuffer
	start: number
	end: number
}
