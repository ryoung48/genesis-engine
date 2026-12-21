import type { LayerMultipliers } from "@/model/starreach/designs/layers/types"
import type { GameState } from "@/model/starreach/state/types"
import type { CraftRow, WeaponRow } from "@/model/starreach/tables/types"

export type DefenseProfile = {
	shield: number
	armor: number
	hull: number
	guided: number
	samples: number
}

export type DefenseClass = "none" | "shield" | "armor" | "balanced"

export type ProfileKey = `${DefenseClass}:${"guided" | "direct"}`

export type ProfileParams = {
	profile: DefenseProfile
}

export type EffectParams = ProfileParams & {
	multipliers: LayerMultipliers
}

export type KeyedEffectParams = EffectParams & {
	id: string
}

export type WeaponProfileParams = ProfileParams & {
	weapon: WeaponRow
}

export type CraftProfileParams = ProfileParams & {
	craft: CraftRow
}

export type PointDefenseParams = ProfileParams & {
	weapon: WeaponRow
}

export type ProfileOfParams = {
	state: GameState
	empire: number
}
