import type { HistoryRecord } from "@/model/history/record/types"
import type { SerializedGenesisWorld } from "@/model/worker-protocol/types"
export interface BuildProceduralStateParams {
	world: SerializedGenesisWorld
	startTimeMs: number
}

export interface AttachNamesParams {
	record: HistoryRecord
	world: SerializedGenesisWorld
}
