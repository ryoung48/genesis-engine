import type { DesignStats } from "@/model/starreach/designs/stats/types"
import type { Ship } from "@/model/starreach/fleets/ships/types"
import type { ModifierSet, WeaponClass } from "@/model/starreach/modifiers/types"

export type SharedParams = {
	mods: ModifierSet
}

export type WeaponClassParams = {
	mods: ModifierSet
	weaponClass: WeaponClass
}

export type ShipFirepowerParams = {
	mods: ModifierSet
	ship: Ship
	stats: DesignStats
}
