import type { EmpireHolders, HoldsParams, TraitHolders } from "@/model/starreach/infernals/traits/types"
import type { ModifierQuery, ModifierSet } from "@/model/starreach/modifiers/types"
import { TABLES } from "@/model/starreach/tables"

const TRAITS = TABLES.infernals().constants[0].traits
const POPS_PER_UNIT = TABLES.economy().constants[0].popsPerJob
const PYROCLASTIC = "pyroclastic"
const CRUCIBLE = "crucible-community"
const UNBREAKABLE = "unbreakable-resolve"
const SLAG = ["shell-slag", "robot-assembly-slag"]
const UNBREAKABLE_STRATA = ["full", "residence"] // infernals_l_english.yml:19 "does not include slaves or lower pop strata"
const ALL_STRATA = ["full", "residence", "slave", "undesirable", "trophy", "assimilation", "servitude-worker", "servitude-specialist", "servitude-any"] // trait_crucible_community has no stratum condition (16_infernals_traits.txt:269)
const SLAVE_OR_BETTER_STRATA = ["full", "residence", "slave", "trophy", "servitude-worker", "servitude-specialist", "servitude-any"] // scripted_triggers/05_scripted_triggers_traits.txt:478 is_slave_or_better

function holds({ state, species, trait }: HoldsParams): boolean {
	return state.species[species]?.traits.includes(trait) ?? false
}

function units({ state, colony, trait, strata }: TraitHolders): number {
	let total = 0
	for (const group of colony.groups) if (strata.includes(group.stratum) && holds({ state, species: group.speciesId, trait })) total += group.count / POPS_PER_UNIT
	return total
}

function empireUnits({ state, empire, trait }: EmpireHolders): number {
	if (!state.species.some((species) => species.traits.includes(trait))) return 0
	let total = 0
	for (const colony of state.colonies) if (colony.empire === empire) total += units({ state, colony, trait, strata: ALL_STRATA })
	return total
}

function groupSource({ state, scope }: ModifierQuery): ModifierSet {
	if (scope.kind !== "group") return {}
	const species = state.species[scope.species]
	const colony = state.colonies[scope.colony]
	if (species === undefined || colony === undefined || species.traits.length === 0) return {}
	const total: Record<string, number> = {}
	if (species.traits.includes(PYROCLASTIC) && state.worlds.bodies.classId[colony.body] === TRAITS.pyroclastic.class) total["pop-growth"] = TRAITS.pyroclastic.growth
	const group = colony.groups.find((entry) => entry.speciesId === scope.species && entry.ethic === scope.ethic)
	if (group !== undefined && SLAG.some((trait) => species.traits.includes(trait)) && SLAVE_OR_BETTER_STRATA.includes(group.stratum)) total[`pop-output:${TRAITS.slag.resource}`] = TRAITS.slag.output
	return total as ModifierSet
}

function colonySource({ state, scope }: ModifierQuery): ModifierSet {
	if (scope.kind !== "colony") return {}
	const colony = state.colonies[scope.colony]
	if (colony === undefined) return {}
	const pops = units({ state, colony, trait: UNBREAKABLE, strata: UNBREAKABLE_STRATA })
	return pops > 0 ? { stability: Math.min(TRAITS.unbreakable.limit, pops * TRAITS.unbreakable.stability) } : {}
}

function empireSource({ state, scope }: ModifierQuery): ModifierSet {
	if (scope.kind !== "empire") return {}
	const pops = empireUnits({ state, empire: scope.empire, trait: CRUCIBLE })
	return pops > 0 ? { "edict-capacity": pops * TRAITS.crucible.edictFund } : {}
}

function modifierSource(query: ModifierQuery): ModifierSet {
	return query.scope.kind === "group" ? groupSource(query) : query.scope.kind === "colony" ? colonySource(query) : empireSource(query)
}

export const INFERNAL_TRAITS = { modifierSource }
