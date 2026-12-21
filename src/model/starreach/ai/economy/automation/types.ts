import type { QueueCommand } from "@/model/starreach/colonies/queue/types"
import type {
	Colony,
	DistrictType,
	ZoneSlot,
} from "@/model/starreach/colonies/types"
import type { ColonyContext } from "@/model/starreach/conditions/types"
import type { ResourceId } from "@/model/starreach/economy/types"
import type { GameState } from "@/model/starreach/state/types"
import type {
	AutomationRow,
	EconomyBuilding,
} from "@/model/starreach/tables/types"

export type ColonyParams = {
	state: GameState
	colony: Colony
}

export type DesignationParams = ColonyParams & {
	designation: string
}

export type GoalParams = ColonyParams & {
	goal: ResourceId
}

export type GoalsParams = ColonyParams & {
	goals: readonly ResourceId[]
}

export type ContextParams = ColonyParams & {
	context: ColonyContext
	goal: ResourceId | undefined
}

export type RowParams = ColonyParams & {
	row: AutomationRow
	context: ColonyContext
	goal: ResourceId | undefined
}

export type FitParams = CommandParams & {
	goal: ResourceId | undefined
}

export type YieldParams = {
	command: QueueCommand
	goal: ResourceId
}

export type JobsProduceParams = {
	jobs: string[]
	goal: ResourceId
}

export type CommandParams = {
	state: GameState
	command: QueueCommand
}

export type BuildingParams = RowParams & {
	building: string
	limit: number
}

export type SwapParams = {
	colony: Colony
	designation: string
	zone: string
	slot: ZoneSlot
}

export type GuardParams = {
	row: EconomyBuilding
	context: ColonyContext
}

export type DistrictJobsParams = {
	colony: Colony
	district: DistrictType
}

export type OpenAheadParams = {
	colony: Colony
	job: string
}

export type AmenityValueParams = {
	state: GameState
	colony: Colony
	row: EconomyBuilding
	gained: number
}

export type AmenityOption = {
	command: QueueCommand
	value: number
}

export type AffinityParams = {
	designation: string
	zone: string
}

export type AmenityBest = {
	command: QueueCommand
	value: number
	price: number
}

export type OptionsParams = {
	state: GameState
	options: readonly AmenityOption[]
}

export type ProjectRanking = {
	options: AmenityOption[]
	free: number
	kind: "district" | "building"
}
