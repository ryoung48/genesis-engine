import type { GateSubject } from "@/model/starreach/leaders/gates/types"
import type { ResearchArea } from "@/model/starreach/modifiers/types"
import type { GameState } from "@/model/starreach/state/types"
import type { LeaderClassId, ModifierGroup } from "@/model/starreach/tables/types"

export type EmpireEffectParams = {
	state: GameState
	empire: number
}

export type AreaEffectParams = EmpireEffectParams & {
	area: ResearchArea
}

export type ColonyEffectParams = {
	state: GameState
	colony: number
}

export type FleetEffectParams = {
	state: GameState
	fleet: number
}

export type LeaderEffectParams = EmpireEffectParams & {
	leader: GateSubject
}

export type ClassGroup = "modifiers" | "planet" | "sector"

export type ClassEffectParams = LeaderEffectParams & {
	class: LeaderClassId
	group: ClassGroup
}

export type PerLevelParams = {
	level: number
	key: string
	perLevel: number
}

export type HoldsParams = {
	state: GameState
	empire: number
	kind: "sector" | "fleet"
	id: number
}

export type PickParams = {
	id: string
}

export type TraitGroupsParams = LeaderEffectParams & {
	pick: (params: PickParams) => readonly ModifierGroup[]
}

export type SkillParams = LeaderEffectParams & {
	bonus: number
}
