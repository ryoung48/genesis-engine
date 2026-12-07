import type { HistoryState, OutbreakRecord } from "@/model/history/record/types"

export interface OutbreakFrameParams {
	outbreaks: OutbreakRecord[]
	provinceMap: HistoryState["provinceMap"]
	count: number
	timeMs: number
}

export interface OutbreakFrameFields {
	provinceDisease: Int32Array
	provinceDiseaseTier: Uint8Array
	provinceDiseaseProgress: Float32Array
	provinceDiseaseAftermath: Float32Array
}
