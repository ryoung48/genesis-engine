import { COMPONENTS } from "@/model/starreach/designs/components"
import { DESIGN_LAYERS } from "@/model/starreach/designs/layers"
import type {
	CraftProfileParams,
	DefenseProfile,
	KeyedEffectParams,
	PointDefenseParams,
	ProfileKey,
	ProfileOfParams,
	ProfileParams,
	WeaponProfileParams,
} from "@/model/starreach/designs/counter/types"

const NO_PROFILE: DefenseProfile = { shield: 0, armor: 0, hull: 1, guided: 0, samples: 0 }
const KILL_STEPS = 100
const KILL_ITERATION_CAP = 10_000
const SHIELD_HEAVY_SHARE = 0.6
const ARMOR_HEAVY_SHARE = 0.4
const GUIDED_THRESHOLD = 0.25
const HANGAR_VALUE_SHARE = 0.5
const PD_DAMAGE_PER_HEALTH = 8
const CACHE_LIMIT = 4096
const EFFECT_CACHE = new Map<string, number>()

function damageToKill({ multipliers, profile }: Omit<KeyedEffectParams, "id">): number {
	const layers = { shield: profile.shield, armor: profile.armor, hull: profile.hull }
	const step = (profile.shield + profile.armor + profile.hull) / KILL_STEPS
	let total = 0
	for (let i = 0; i < KILL_ITERATION_CAP && layers.hull > 0; i++) {
		DESIGN_LAYERS.hit({ layers, weapon: multipliers, damage: step, hardening: DESIGN_LAYERS.NO_HARDENING })
		total += step
	}
	return total
}

function effectiveness({ id, multipliers, profile }: KeyedEffectParams): number {
	if (profile.samples === 0) return 1
	const key = `${id}|${Math.round(profile.shield)}|${Math.round(profile.armor)}|${Math.round(profile.hull)}`
	const known = EFFECT_CACHE.get(key)
	if (known !== undefined) return known
	const value = (profile.shield + profile.armor + profile.hull) / damageToKill({ multipliers, profile })
	if (EFFECT_CACHE.size >= CACHE_LIMIT) EFFECT_CACHE.clear()
	EFFECT_CACHE.set(key, value)
	return value
}

function profileOf({ state, empire }: ProfileOfParams): DefenseProfile {
	return state.composition.profiles[empire] ?? NO_PROFILE
}

function weaponValue({ weapon, profile }: WeaponProfileParams): number {
	return COMPONENTS.damagePerTick({ weapon }) * effectiveness({ id: weapon.id, multipliers: weapon, profile })
}

function lineScore({ weapon, profile }: WeaponProfileParams): number {
	return COMPONENTS.damagePerCost({ weapon }) * effectiveness({ id: weapon.id, multipliers: weapon, profile })
}

function craftValue({ craft, profile }: CraftProfileParams): number {
	const multipliers = COMPONENTS.craftMultipliers({ craft })
	return HANGAR_VALUE_SHARE * COMPONENTS.craftDamagePerTick({ craft }) * effectiveness({ id: craft.id, multipliers, profile })
}

function pointDefenseValue({ weapon, profile }: PointDefenseParams): number {
	return COMPONENTS.damagePerTick({ weapon }) * profile.guided * PD_DAMAGE_PER_HEALTH
}

function classOf({ profile }: ProfileParams): ProfileKey {
	const guided = profile.guided >= GUIDED_THRESHOLD ? "guided" : "direct"
	if (profile.samples === 0) return `none:${guided}`
	const share = profile.shield / Math.max(1, profile.shield + profile.armor)
	if (share >= SHIELD_HEAVY_SHARE) return `shield:${guided}`
	if (share <= ARMOR_HEAVY_SHARE) return `armor:${guided}`
	return `balanced:${guided}`
}

export const COUNTER = {
	NO_PROFILE,
	profileOf,
	HANGAR_VALUE_SHARE,
	PD_DAMAGE_PER_HEALTH,
	effectiveness,
	weaponValue,
	lineScore,
	craftValue,
	pointDefenseValue,
	classOf,
}
