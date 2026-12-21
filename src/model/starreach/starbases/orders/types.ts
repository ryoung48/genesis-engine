import type { Layers } from "@/model/starreach/designs/layers/types"
import type { GameState } from "@/model/starreach/state/types"
import type { StarbaseLevelId } from "@/model/starreach/tables/types"
import type {
	BuildBuildingCommand,
	BuildModuleCommand,
	BuildPlatformCommand,
	OrderKind,
	Starbase,
	StarbaseCommand,
	StarbaseOrder,
	StarbaseRejection,
	UpgradeStarbaseCommand,
} from "@/model/starreach/starbases/types"

export type Plan =
	| { accepted: true; kind: OrderKind; target: string; days: number; cost: Record<string, number> }
	| { accepted: false; reason: StarbaseRejection }

export type PlanParams = {
	state: GameState
	command: StarbaseCommand
	starbase: Starbase
}

export type LevelPlanParams = {
	state: GameState
	command: UpgradeStarbaseCommand
	starbase: Starbase
}

export type ModulePlanParams = {
	state: GameState
	command: BuildModuleCommand
	starbase: Starbase
}

export type BuildingPlanParams = {
	state: GameState
	command: BuildBuildingCommand
	starbase: Starbase
}

export type PlatformPlanParams = {
	state: GameState
	command: BuildPlatformCommand
	starbase: Starbase
}

export type QueuedParams = {
	starbase: Starbase
	kind: OrderKind
}

export type CompleteParams = {
	state: GameState
	starbase: Starbase
	order: StarbaseOrder
}

export type EnqueueParams = { // M33
	state: GameState
	empire: number
	starbase: Starbase
	planned: Extract<Plan, { accepted: true }>
}

export type YardParams = {
	state: GameState
	starbase: Starbase
}

export type EmpireRefParams = {
	state: GameState
	empire: number
}

export type ScaledDaysParams = {
	days: number
	speed: number
}

export type ScaledCostParams = {
	cost: Record<string, number>
	mult: number
}

export type SettleParams = {
	state: GameState
	starbase: Starbase
	before: Layers
}

export type StartLayout = {
	level: StarbaseLevelId
	modules: string[]
	buildings: string[]
}
