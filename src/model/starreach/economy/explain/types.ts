import type { Colony, PopGroup } from "@/model/starreach/colonies/types"
import type { ResourceId } from "@/model/starreach/economy/types"
import type { JobId } from "@/model/starreach/modifiers/types"
import type { GameState } from "@/model/starreach/state/types"

export type IncomeParams = {
	state: GameState
	empire: number
	resource: ResourceId
}

export type JobOutputParams = {
	state: GameState
	colony: Colony
	group: PopGroup
	job: JobId
}
