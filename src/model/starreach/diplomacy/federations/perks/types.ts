import type { Federation } from "@/model/starreach/diplomacy/federations/types"
import type { ModifierSet } from "@/model/starreach/modifiers/types"

export type PerkSetRef = {
	federation: Federation
}

export type PerkScope = "members" | "leader"

export type PerkEffectRef = PerkSetRef & {
	scope: PerkScope
}

export type PerkModifierRef = PerkSetRef & {
	key: string
}

export type PerkSets = Record<PerkScope, ModifierSet>
