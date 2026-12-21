import type { JobId, ModifierKey, ModifierSet, RuralDistrict } from "@/model/starreach/modifiers/types"
import type { StabilityReport } from "@/model/starreach/stability/types"
import type { GameState } from "@/model/starreach/state/types"

export type DistrictType = "city" | RuralDistrict

export type ZoneSlot = "government" | "city-1" | "city-2" | "minerals" | "energy" | "food"

export type Stratum = "full" | "residence" | "slave" | "undesirable" | "trophy" | "assimilation" | "servitude-worker" | "servitude-specialist" | "servitude-any"

export type PopGroup = {
	speciesId: number
	stratum: Stratum
	ethic: string
	count: number
}

export type BuiltBuilding = { slot: ZoneSlot; id: string }

export type QueueKind = "district" | "zone" | "building" | "upgrade" | "capital" | "blocker"

export type QueueItem = {
	kind: QueueKind
	target: string
	slot: ZoneSlot | "none"
	replaces: string
	remaining: number
}

export type JobTable = Record<JobId, number>

export type ColonyReport = {
	housing: number
	pops: number
	capacity: JobTable
	filled: JobTable
	unemployed: number[]
	openJobs: number
}

export type Colony = {
	id: number
	empire: number
	body: number
	system: number
	groups: PopGroup[]
	districts: Record<DistrictType, number>
	zones: Record<ZoneSlot, string>
	buildings: BuiltBuilding[]
	capitalTier: number
	ascensionTier: number
	occupier: number
	development: number
	queue: QueueItem[]
	report: ColonyReport
	stability: StabilityReport
}

export type HolderParams = {
	colony: Pick<Colony, "empire" | "occupier">
}

export type ColonyRef = {
	state: GameState
	colony: number
}

export type DistrictRef = {
	state: GameState
	colony: number
	district: DistrictType
}

export type SlotParams = {
	state: GameState
	colony: number
	mods: Record<string, number | undefined>
}

export type CapParams = SlotParams & {
	district: DistrictType
}

export type DamageDevelopmentParams = {
	colony: Colony
	stance: number
}

export type DevelopingParams = {
	colony: Pick<Colony, "development">
}

export type FoundParams = {
	state: GameState
	empire: number
	body: number
	pops: number
}

export type AddJobsParams = {
	table: JobTable
	jobs: Record<string, number>
	times: number
}

export type PopsParams = {
	groups: readonly PopGroup[]
}

export type GroupModsParams = {
	state: GameState
	colony: Colony
	group: PopGroup
	base: ModifierSet
}

export type HousingUseParams = {
	mods: Record<string, number | undefined>
}

export type ExplainColonyParams = {
	state: GameState
	colony: Colony
	key: ModifierKey
}

export type ExplainGroupParams = ExplainColonyParams & {
	group: PopGroup
}
