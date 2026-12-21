import type { Ship } from "@/model/starreach/fleets/ships/types"
import type { GameState } from "@/model/starreach/state/types"
import type { CreatureRow, CreatureStageRow, SpecimenRarity } from "@/model/starreach/tables/types"

export type CreatureShip = {
	ship: number
	category: string
	rarity: SpecimenRarity
	born: number
	stage: string
}

export type EmpireCreatures = {
	dna: Record<string, number>
	built: Record<string, number>
	unique: string[]
	designs: Record<string, number>
	ships: CreatureShip[]
	nextHatch: number
}

export type CreatureStats = {
	hatched: number
	culled: number
	grown: number
	mutationsFitted: number
	uniqueUnlocks: number
	designs: number
}

export type CreaturesState = {
	empires: EmpireCreatures[]
	stats: CreatureStats
}

export type EmpireRef = {
	state: GameState
	empire: number
}

export type CategoryRef = EmpireRef & {
	row: CreatureRow
}

export type StageIndexParams = {
	row: CreatureRow
	age: number
}

export type FindShipParams = {
	state: GameState
	id: number
}

export type FoundShip = {
	ship: Ship
	fleet: number
}

export type CritterRef = EmpireRef & {
	index: number
}

export type HatchParams = EmpireRef & {
	row: CreatureRow
	rarity: SpecimenRarity
}

export type PayParams = EmpireRef & {
	cost: Record<string, number>
}

export type RegrowParams = EmpireRef & {
	record: CreatureShip
	stage: CreatureStageRow
}

export type SizeParams = EmpireRef & {
	size: number
}

export type NoteParams = CategoryRef & {
	size: number
}

export type FitParams = EmpireRef & {
	stage: CreatureStageRow
	rarity: SpecimenRarity
}

export type Fitted = {
	design: number
	cost: Record<string, number>
	mutations: number
}
