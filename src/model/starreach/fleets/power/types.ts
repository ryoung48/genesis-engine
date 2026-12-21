import type { Design } from "@/model/starreach/designs/types"
import type { Ship } from "@/model/starreach/fleets/ships/types"
import type { Fleet } from "@/model/starreach/fleets/types"
import type { ModifierSet } from "@/model/starreach/modifiers/types"
import type { GameState } from "@/model/starreach/state/types"
import type { WeaponRow } from "@/model/starreach/tables/types"

export type PowerParams = {
	state: GameState
	fleet: Fleet
}

export type EmpirePowerParams = {
	state: GameState
	empire: number
}

export type ShipsPowerParams = {
	state: GameState
	empire: number
	ships: Ship[]
}

export type ShipPowerParams = {
	ship: Ship
	design: Design
	mods: ModifierSet
}

export type ArmedParams = {
	damagePerTick: number
	accuracy: number
	tracking: number
	range: number
	layers: Pick<WeaponRow, "hullDamage" | "shieldDamage" | "shieldPenetration" | "armorDamage" | "armorPenetration">
}

export type DamageParams = {
	design: Design
	mods: ModifierSet
}
