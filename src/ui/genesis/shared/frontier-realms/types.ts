import type { WorldFrame } from "@/model/history/world-frame/types"
import type { SerializedGenesisWorld } from "@/model/worker-protocol/types"

export interface FrontierRealms {
	owner: Int32Array
	tribal: ReadonlySet<number>
}

export interface FrontierRealmsParams {
	world: SerializedGenesisWorld
	frame: WorldFrame | null
}
