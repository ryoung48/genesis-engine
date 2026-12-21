import type { ClearBlockerCommand } from "@/model/starreach/colonies/blockers/types"
import type { Colony, DistrictType, QueueItem, ZoneSlot } from "@/model/starreach/colonies/types"
import type { ResourceStock } from "@/model/starreach/economy/types"
import type { GameState } from "@/model/starreach/state/types"

export type QueueDistrictCommand = {
	kind: "queue-district"
	empire: number
	colony: number
	district: DistrictType
}

export type QueueZoneCommand = {
	kind: "queue-zone"
	empire: number
	colony: number
	slot: ZoneSlot
	zone: string
}

export type QueueBuildingCommand = {
	kind: "queue-building"
	empire: number
	colony: number
	slot: ZoneSlot
	building: string
}

export type UpgradeBuildingCommand = {
	kind: "upgrade-building"
	empire: number
	colony: number
	slot: ZoneSlot
	building: string
}

export type UpgradeCapitalCommand = {
	kind: "upgrade-capital"
	empire: number
	colony: number
}

export type QueueCommand =
	| ClearBlockerCommand
	| QueueDistrictCommand
	| QueueZoneCommand
	| QueueBuildingCommand
	| UpgradeBuildingCommand
	| UpgradeCapitalCommand

export type QueueRejection =
	| "unknown-colony"
	| "not-owner"
	| "unknown-row"
	| "district-cap"
	| "missing-tech"
	| "unaffordable"
	| "slot-locked"
	| "zone-mismatch"
	| "zone-duplicate"
	| "no-zone"
	| "building-mismatch"
	| "building-slots-full"
	| "planet-limit"
	| "empire-limit"
	| "upgrade-only"
	| "no-upgrade"
	| "capital-max"
	| "capital-pops"
	| "already-queued"
	| "no-blocker"
	| "not-clearable"
	| "under-colonization"

export type QueueResult = { accepted: true } | { accepted: false; reason: QueueRejection }

export type QueueParams = {
	state: GameState
	command: QueueCommand
}

export type Plan = {
	kind: QueueItem["kind"]
	target: string
	slot: ZoneSlot | "none"
	replaces: string
	cost: Record<string, number>
	days: number
}

export type PlanResult = { plan: Plan } | { reason: QueueRejection }

export type PlanParams = {
	state: GameState
	colony: Colony
	command: QueueCommand
}

export type CheckBuildingParams = {
	state: GameState
	colony: Colony
	building: string
}

export type AffordParams = {
	resources: ResourceStock
	cost: Record<string, number>
}

export type PricedParams = {
	state: GameState
	colony: Colony
	cost: Record<string, number>
	days: number
	costKey: "building-cost" | "district-cost"
	speedKey: "building-speed" | "district-speed"
}

export type ScaledDaysParams = { days: number; speed: number }

export type PricedResult = { cost: Record<string, number>; days: number }

export type CompleteParams = {
	state: GameState
	colony: Colony
	item: QueueItem
}

export type CountParams = {
	colony: Colony
	kind: QueueItem["kind"]
	target: string
}
