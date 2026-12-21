import type { SharedParams, ShipFirepowerParams, WeaponClassParams } from "@/model/starreach/combat/firepower/types"
import { SHIP_RANKS } from "@/model/starreach/combat/ranks"
import type { HullId } from "@/model/starreach/tables/types"

function shared({ mods }: SharedParams): number {
	return (1 + (mods["weapon-damage"] ?? 0)) * (1 + (mods["ship-fire-rate"] ?? 0))
}

function ofClass({ mods, weaponClass }: WeaponClassParams): number {
	return (1 + (mods[`weapon-damage:${weaponClass}`] ?? 0)) * (1 + (mods[`weapon-fire-rate:${weaponClass}`] ?? 0))
}

function ofShip({ mods, ship, stats }: ShipFirepowerParams): number {
	return (1 + SHIP_RANKS.rowOf({ ship }).damage) * (1 + stats.fireRate) * Math.max(0, 1 + (mods[`ship-weapon-damage:${ship.kind as HullId}`] ?? 0)) // M43g shipsize_ember_*_weapon_damage
}

export const FIREPOWER = { shared, ofClass, ofShip }
