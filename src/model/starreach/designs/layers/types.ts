import type { WeaponRow } from "@/model/starreach/tables/types"

export type Layers = {
	shield: number
	armor: number
	hull: number
}

export type LayerMultipliers = Pick<WeaponRow, "hullDamage" | "shieldDamage" | "shieldPenetration" | "armorDamage" | "armorPenetration">

export type Hardening = {
	shield: number
	armor: number
}

export type HitParams = {
	layers: Layers
	weapon: LayerMultipliers
	damage: number
	hardening: Hardening
}

export type PassParams = {
	layer: "shield" | "armor"
	layers: Layers
	incoming: number
	multiplier: number
	penetration: number
	hardening: number
}
