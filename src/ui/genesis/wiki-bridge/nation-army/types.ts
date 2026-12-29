import type { WorldFrame } from "@/model/history/world-frame/types"
import type { SerializedGenesisWorld } from "@/model/worker-protocol/types"

export interface DescribeNationArmyParams {
	world: SerializedGenesisWorld
	frame: WorldFrame
	nationId: number
	provinces: readonly number[]
}

export interface PercentsParams {
	rows: ReadonlyArray<{ soldiers: number }>
	// What the shares add up to.
	total: number
}
