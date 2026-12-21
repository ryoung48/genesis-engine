import type { BodyFeaturesParams, Surface } from "@/model/starreach/colonies/features/types"
import type { ModifierQuery, ModifierSet, ModifierSource } from "@/model/starreach/modifiers/types"
import { TABLES } from "@/model/starreach/tables"

const EFFECTS = new Map(TABLES.worlds().features.map((row) => [row.id, TABLES.sumModifiers(row.modifiers)]))

function effects(id:string){
	return EFFECTS.get(id)??{}
}

function ofBody({ state, body }: BodyFeaturesParams): ModifierSet {
	const total: Record<string, number> = {}
	for (const id of state.worlds.features.features[body] ?? []) {
		for (const [key, value] of Object.entries(effects(id))) total[key] = (total[key] ?? 0) + value
	}
	return total as ModifierSet
}

function modifierSource({ state, scope }: ModifierQuery): ModifierSet {
	if (scope.kind !== "colony") return {}
	const colony = state.colonies[scope.colony]
	return colony ? ofBody({ state, body: colony.body }) : {}
}

function surface({state,body}:BodyFeaturesParams):Surface{
	const {worlds}=state
	return {features:worlds.features.features[body]??[],blockers:worlds.deposits.blockers[body]??[],deposits:worlds.deposits.deposits[body]??[]}
}

export const COLONY_FEATURES = { effects, surface, ofBody, modifierSource: modifierSource satisfies ModifierSource }
