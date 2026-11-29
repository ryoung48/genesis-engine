import type { HistoryState } from "@/model/history/sim/engine/state/types"
import type { GovernmentFamily, GovernmentType } from "@/model/society/types"

export interface GovernmentReportParams {
	engine: HistoryState
}

export interface GovernmentCounts {
	realms: number
	populationShare: number
	sizeBands: Record<string, number>
}

export interface GovernmentReport {
	types: Partial<Record<GovernmentType, GovernmentCounts>>
	families: Partial<Record<GovernmentFamily, number>>
}
