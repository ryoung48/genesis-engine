import type { HistoryState, OutbreakRecord } from "@/model/history/record/types"
import type { EpidemicFrame } from "@/model/history/world-frame/types"

export interface OutbreakFrameParams {
	outbreaks: OutbreakRecord[]
	provinceMap: HistoryState["provinceMap"]
	count: number
	timeMs: number
}

export interface OutbreakFrameFields {
	provinceDisease: Int32Array
	provinceDiseaseTier: Uint8Array
	provinceEpidemic: Int32Array
	provinceDiseaseProgress: Float32Array
	provinceDiseaseAftermath: Float32Array
	epidemics: EpidemicFrame[]
}
