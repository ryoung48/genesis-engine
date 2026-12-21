import type { Layout } from "@/model/starreach/designs/layout/types"

export type DesignStats = {
	hull: number
	armor: number
	shield: number
	shieldRegen: number
	evasion: number
	tracking: number
	speed: number
	power: number
	navalSize: number
	buildDays: number
	damagePerTick: number
	pointDefensePerTick: number
	guidedPerTick: number
	jump: boolean
	cost: Record<string, number>
	upkeepEnergy: number
	upkeepAlloys: number
	upkeepFood: number // M35
	upkeepEntropy: number // M43g
	growth: number // M35 bioship growth progress per month
	growthAura: number // M36 growth progress per month a growth aura adds to the ships around it
	armorRegenFlat: number // M36 armor points a day while armor is below the bio armor regen threshold
	mandibleDamage: number // M36 weapon_type_mandible_weapon_damage_mult
	armorDamage: number // M36 ship_armor_damage_mult
	craftCooldown: number // M36 strike_craft_cooldown_mult
	sizeHullMult: number // M36 ship_hull_mult of the ship size itself, added to the empire's hull modifiers (offspring hulls, 21_overlord.txt)
	sizeArmorMult: number // M36 ship_armor_mult of the ship size
	sizeShieldMult: number // M36 ship_shield_mult of the ship size
	offspring: boolean // M36 the design sits on an offspring hull
	fireRate: number
	accuracy: number
	explosiveDamage: number
	starbaseDamage: number
	armorHardening: number
	shieldHardening: number
	hullRegen: number
	armorRegen: number
	rangeMult: number
	engagementMult: number
	holdRange: number
	kites: boolean
	cloak: number
}

export type WeaponGroup = {
	component: string
	count: number
}

export type LayoutParams = {
	layout: Layout
}

export type CostParams = {
	total: Record<string, number>
	add: Record<string, number>
}
