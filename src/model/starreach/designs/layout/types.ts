import type { Available } from "@/model/starreach/designs/components/types"
import type { DefenseProfile } from "@/model/starreach/designs/counter/types"
import type { LayoutPreference } from "@/model/starreach/designs/preferences/types"
import type {
	ComputerRow,
	CraftRow,
	HullId,
	SectionRow,
	ShipRole,
	UtilityKind,
	UtilityRow,
	WeaponLine,
	WeaponPreference,
	WeaponRow,
	WeaponSlotSize,
} from "@/model/starreach/tables/types"

export type DesignSection = {
	section: string
	weapons: string[]
	craft: string[]
	utilities: string[]
}

export type Layout = {
	hull: HullId
	role: ShipRole
	computer: string
	line: WeaponLine
	sections: DesignSection[]
	reactor: string
	thruster: string
	sensor: string
	ftl: string | null
	aura: string // M32 titan aura id, empty on other hulls
	growth: string // M35 bio growth component id, empty on hulls that do not grow
}

export type FitDimension = "shield" | "weapon" | "thruster" | "ftl" | "aux"

export type Fit = Record<FitDimension, number>

export type SizedUtility = "small" | "medium" | "large"

export type Menu = {
	weapons: Record<WeaponSlotSize, WeaponRow[]>
	craft: CraftRow[]
	jumpDrive: UtilityRow[]
	armor: Record<SizedUtility, UtilityRow[]>
	shield: Record<SizedUtility, UtilityRow[]>
	reactor: UtilityRow[]
	thruster: UtilityRow[]
	sensor: UtilityRow[]
	growth: UtilityRow[] // M35
	special: UtilityRow[] // M36 the best available tier of each special part line of the hull's family
	booster: UtilityRow[]
	aux: UtilityRow[]
	computer: ComputerRow
	armorShare: number
}

export type BuildParams = {
	hull: HullId
	role: ShipRole
	available: Available
	profile: DefenseProfile
	preference: LayoutPreference
}

export type MenuParams = BuildParams & {
	line: WeaponLine
}

export type LayoutAtParams = {
	hull: HullId
	role: ShipRole
	line: WeaponLine
	menu: Menu
	sections: SectionRow[]
	fit: Fit
}

export type AuxCursor = {
	placed: number
	total: number
}

export type SpecialParams = {
	menu: Menu
	sections: SectionRow[]
}

export type PlaceParams = {
	filled: DesignSection[]
	sections: SectionRow[]
	specials: UtilityRow[]
}

export type SectionFillParams = {
	menu: Menu
	section: SectionRow
	fit: Fit
	aux: AuxCursor
}

export type PickSectionParams = {
	menu: Menu
	profile: DefenseProfile
	candidates: SectionRow[]
	role: ShipRole
}

export type LineParams = {
	weapons: WeaponRow[]
	profile: DefenseProfile
}

export type RoleWeaponsParams = {
	weapons: WeaponRow[]
	preferred: WeaponPreference
	role: ShipRole
}

export type PreferredLineParams = LineParams & RoleWeaponsParams

export type AuxAtParams = {
	menu: Menu
	index: number
	total: number
	fit: Fit
}

export type LadderParams = {
	weapons: WeaponRow[]
	preferred: WeaponPreference
	profile: DefenseProfile
	size: WeaponSlotSize
	line: WeaponLine
	role: ShipRole
}

export type ComputerPickParams = {
	computers: ComputerRow[]
	hull: HullId
	role: ShipRole
}

export type PickParams<Row> = {
	ladder: Row[]
	drop: number
}

export type UtilityLadderParams = {
	utilities: UtilityRow[]
	kind: UtilityKind
	hull: HullId
	slot: string
}

export type SectionScoreParams = {
	menu: Menu
	profile: DefenseProfile
	candidate: SectionRow
}

export type KeyParams = {
	layout: Layout
}

export type ReduceParams = {
	hull: HullId
	role: ShipRole
	line: WeaponLine
	menu: Menu
	sections: SectionRow[]
	fit: Fit
	layout: Layout
}

export type Reduction = {
	fit: Fit
	layout: Layout
	power: number
}
