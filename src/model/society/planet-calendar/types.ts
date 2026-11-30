import type { FarmingResult } from "@/model/society/farming/types"
import type {
	CradleChoice,
	MigrationResult,
} from "@/model/society/migration/types"
import type { TimelineParams } from "@/model/society/tech-level/start-year/types"

export interface PlanetYearsParams {
	years: Int32Array
	offset: number
}

export interface RebaseParams {
	migration: MigrationResult
	farming: FarmingResult
	cradles: CradleChoice[]
	graph: TimelineParams["graph"]
	startYear: number
	horizonYear: number
}

export interface RebasedCalendar {
	startYear: number
	arrivalYear: Int32Array
	contactYear: Int32Array
	cradles: CradleChoice[]
	farming: FarmingResult
}
