import type { HistoryRecord } from "@/model/history/record/types"
import type { PartitionRow } from "@/model/history/world-frame/types"
import type { LanguageNames } from "@/model/society/language/names"
import type { SerializedGenesisWorld } from "@/model/worker-protocol/types"
export interface BuildProceduralStateParams {
	world: SerializedGenesisWorld
	startTimeMs: number
}

export interface AttachNamesParams {
	record: HistoryRecord
	world: SerializedGenesisWorld
}

export interface PartitionsParams {
	world: SerializedGenesisWorld
	names: LanguageNames
}

export interface ProceduralPartitions {
	cultureRows: PartitionRow[]
	religionRows: PartitionRow[]
	provinceCulture: Int32Array
	provinceReligion: Int32Array
	provinceCultureBlendSecondary: Int32Array
	heritageOfCulture: Int32Array
}

export interface StateFromRecordParams {
	world: SerializedGenesisWorld
	record: HistoryRecord
}
