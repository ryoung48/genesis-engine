import type { Colony } from "@/model/starreach/colonies/types"
import type { EmpireRef } from "@/model/starreach/flags/types"
import type { Leader } from "@/model/starreach/leaders/types"
import type { EventChainKind, LeaderClassId } from "@/model/starreach/tables/types"
import type { WarSide } from "@/model/starreach/war/types"

export type LatchedProvider = (ref: EmpireRef) => boolean

export type CounterProvider = (ref: EmpireRef) => number

export type ColoniesRef = {
	colonies: Colony[]
}

export type DistrictParams = ColoniesRef & {
	district: string
}

export type ClassRef = EmpireRef & {
	class: LeaderClassId
}

export type RosterParams = EmpireRef & {
	test: (leader: Leader) => boolean
}

export type ChainRef = EmpireRef & {
	kind: EventChainKind
}

export type FamilyRef = EmpireRef & {
	family: string
	stage: string
}

export type PactParams = EmpireRef & {
	kind: string
}

export type SideRef = {
	members: { empire: number; side: WarSide }[]
	empire: number
}

export type ResourceRef = EmpireRef & {
	resource: string
}

export type LeveledRef = ClassRef & {
	level: number
}

export type HomeRef = EmpireRef & {
	system: number
}

export type ThresholdRef = EmpireRef & {
	threshold: number
}
