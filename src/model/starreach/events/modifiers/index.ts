import type { AddModifierParams, StateRef } from "@/model/starreach/events/modifiers/types"
import { MODIFIERS } from "@/model/starreach/modifiers"
import type { ModifierQuery, ModifierSet } from "@/model/starreach/modifiers/types"

function source({ state, scope }: ModifierQuery): ModifierSet {
	if (scope.kind !== "empire" && scope.kind !== "area") return {}
	const total: Record<string, number> = {}
	for (const entry of state.events.modifiers) {
		if (entry.empire === scope.empire && entry.until > state.day) total[entry.key] = (total[entry.key] ?? 0) + entry.value
	}
	return total as ModifierSet
}

function add({ state, modifier }: AddModifierParams): void {
	state.events.modifiers.push(modifier)
	MODIFIERS.invalidate()
}

function expire({ state }: StateRef): void {
	const kept = state.events.modifiers.filter((entry) => entry.until > state.day)
	if (kept.length === state.events.modifiers.length) return
	state.events.modifiers = kept
	MODIFIERS.invalidate()
}

export const EVENT_MODIFIERS = { source, add, expire }
