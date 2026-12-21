import type { ModifierQuery, ModifierSet } from "@/model/starreach/modifiers/types"
import type { LevelCostParams, LevelParams } from "@/model/starreach/research/repeatables/types"
import { TREE } from "@/model/starreach/research/tree"

function level({ state, empire, id }: LevelParams): number {
	return state.research[empire]?.repeatables[id] ?? 0
}

function baseCost({ id, level: current }: LevelCostParams): number {
	const row = TREE.repeatable({ id })!
	return row.cost + row.costPerLevel * current
}

function advance({ state, empire, id }: LevelParams): void {
	const levels = state.research[empire]!.repeatables
	levels[id] = (levels[id] ?? 0) + 1
}

function modifierSource({ state, scope }: ModifierQuery): ModifierSet {
	if (scope.kind !== "empire" && scope.kind !== "area") return {}
	const levels = state.research[scope.empire]?.repeatables
	if (levels === undefined) return {}
	const total: Record<string, number> = {}
	for (const [id, count] of Object.entries(levels)) {
		for (const [key, value] of Object.entries(TREE.modifiers({ id }))) {
			total[key] = (total[key] ?? 0) + (value ?? 0) * count
		}
	}
	return total as ModifierSet
}

export const REPEATABLES = { level, baseCost, advance, modifierSource }
