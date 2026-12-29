import type { ForceService } from "@/model/history/force/types"
import type { WorldFrame } from "@/model/history/world-frame/types"
import type { SerializedGenesisWorld } from "@/model/worker-protocol/types"

export interface DescribeNationForcesParams {
	world: SerializedGenesisWorld
	frame: WorldFrame
	nationId: number
	provinces: readonly number[]
}

export interface PercentsParams {
	rows: ReadonlyArray<{ count: number }>
	// What the shares add up to.
	total: number
}

export interface GroupsParams<Service extends string> {
	services: readonly ForceService<Service>[]
	colors: Readonly<Record<Service, string>>
}
