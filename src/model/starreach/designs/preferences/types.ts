import type { DoctrineId, WeaponPreference } from "@/model/starreach/tables/types"

export type DefenseRatios = {
	armorRatio: number
	shieldsRatio: number
}

export type LayoutPreference = DefenseRatios & {
	weapon: WeaponPreference
}

export type ShipPreferences = LayoutPreference & {
	doctrine: DoctrineId
}
