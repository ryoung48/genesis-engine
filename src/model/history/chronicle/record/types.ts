import type { Chronicle } from "@/model/history/chronicle/types"
import type { SerializedGenesisWorld } from "@/model/worker-protocol/types"

export interface BuildChronicleRecordParams {
	chronicle: Chronicle
	world: SerializedGenesisWorld
	endYear: number
	yearOffset: number
}

export interface WarPair {
	attacker: number
	defender: number
	start: number
}
