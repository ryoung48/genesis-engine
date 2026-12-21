import type { GameState } from "@/model/starreach/state/types"
import type { ComputerRow, CraftRow, HullId, HullRow, SectionRow, UtilityRow, WeaponRow } from "@/model/starreach/tables/types"

export type Available = {
	hulls: HullRow[]
	sections: SectionRow[]
	weapons: WeaponRow[]
	craft: CraftRow[]
	utilities: UtilityRow[]
	computers: ComputerRow[]
}

export type EmpireRef = {
	state: GameState
	empire: number
}

export type HullOpenParams = EmpireRef & {
	row: HullRow
}

export type IdParams = {
	id: string
}

export type WeaponDamageParams = {
	weapon: WeaponRow
}

export type CraftDamageParams = {
	craft: CraftRow
}

export type CraftMultipliersParams = CraftDamageParams

export type CostSupplyParams = EmpireRef & {
	cost: Record<string, number>
}

export type BestWeaponParams = {
	weapons: readonly WeaponRow[]
	line: WeaponRow["line"]
	size: WeaponRow["size"]
}

export type FitsParams = {
	id: string
	hull: HullId
}
