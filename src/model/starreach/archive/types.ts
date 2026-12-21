import type { GameState } from "@/model/starreach/state/types"
import type { SpecimenRow, SpecimenType } from "@/model/starreach/tables/types"

export type HeldSpecimen = {
	specimen: string
	day: number
	exhibited: boolean
	storedUntil: number
}

export type EmpireArchive = {
	held: HeldSpecimen[]
	unlocked: Record<SpecimenType, number>
}

export type ArchiveStats = {
	found: number
	sold: number
	swapped: number
	unlocks: number
	energyFromSales: number
}

export type ArchiveState = {
	empires: EmpireArchive[]
	stats: ArchiveStats
}

export type StateRef = {
	state: GameState
}

export type EmpireRef = StateRef & {
	empire: number
}

export type RowRef = {
	row: SpecimenRow
}

export type EmpireRowRef = EmpireRef & RowRef

export type ListParams = EmpireRef & {
	type: SpecimenType
	shown: boolean
}

export type Listed = {
	entry: HeldSpecimen
	row: SpecimenRow
}

export type SortParams = {
	rows: Listed[]
}
