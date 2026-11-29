import type { HistoryState } from "@/model/history/sim/engine/state/types"
import type {
	GovernmentForm,
	GovernmentSuccession,
} from "@/model/society/government/types"

export interface GovernmentReportParams {
	engine: HistoryState
}

export interface GovernmentCounts {
	realms: number
	populationShare: number
	sizeBands: Record<string, number>
}

export interface GovernmentReport {
	formAuthority: Record<string, GovernmentCounts>
	forms: Partial<Record<GovernmentForm, number>>
	successions: Partial<Record<GovernmentSuccession, number>>
}
