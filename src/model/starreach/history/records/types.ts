import type { HistoryEvent, HistoryMeasure, HistoryState } from "@/model/starreach/history/types"

export type RecordEventParams = {
	history: HistoryState
	event: HistoryEvent
}

export type RecordYearParams = {
	history: HistoryState
	rows: Record<HistoryMeasure, number[]>
	yearCap: number
}
