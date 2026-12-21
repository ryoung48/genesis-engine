import { NOMAD_LEVELS } from "@/model/starreach/nomads/levels"
import type { ModifierQuery, ModifierSet } from "@/model/starreach/modifiers/types"
import type { HarvestMultParams } from "@/model/starreach/nomads/effects/types"
import type { ModifierEntry } from "@/model/starreach/tables/types"
import { TABLES } from "@/model/starreach/tables"

const TABLE = TABLES.nomads()
const BUILDINGS = new Map(TABLE.arkshipBuildings.map((row) => [row.id, row]))
const SPINAL = new Map(TABLE.arkshipSpinal.map((row) => [row.id, row]))
const ENGINEERING_BAY = "arkship-engineering-bay"
const MINING_ARRAY = "arkship-mining-array"
const MINING_ARRAY_HARVEST = 0.05 // common/starbase_modules/00_arkship_utility_modules.txt:326 arkship_harvest_resources_produces_mult

const COLONY_SUPPORT = { "building-speed": 0.5, "building-cost": -0.25, "pop-growth": 0.1, "assembly-speed": 0.1 } // static_modifiers/25_static_modifiers_nomads.txt:729-738 nomad_contract_colony_support_*: planet_building_build_speed_mult, planet_buildings_cost_mult, logistic_growth_mult, planet_pop_assembly_mult
const SIGHTSEEING_SUPPORT = { "job-output:specialist": 0.05 } // 25_static_modifiers_nomads.txt:722-727 nomad_contract_sightseeing planet_jobs_specialist_produces_mult; its pop_cat_ruler_bonus_workforce_mult 0.1 has no ruler output key in the economy
const COMPACT_DISTRICTS = 1 // common/deposits/17_nomads_deposits.txt:107-109 d_compact_modules planet_max_districts_add

function harvestMult({ arkship }: HarvestMultParams): number {
	const innate = NOMAD_LEVELS.of({ level: arkship.level }).innate.harvest ?? 0
	const array = arkship.modules.includes(MINING_ARRAY) ? MINING_ARRAY_HARVEST : 0
	const refinery = SPINAL.get(arkship.spinal)?.harvestMult ?? 0
	return 1 + innate + array + refinery
}

function sum({ entries }: { entries: readonly ModifierEntry[] }): ModifierSet {
	const total: Record<string, number> = {}
	for (const entry of entries) total[entry.key] = (total[entry.key] ?? 0) + entry.value
	return total as ModifierSet
}

function supportOf({ state, colony }: { state: ModifierQuery["state"]; colony: number }): Record<string, number> {
	const total: Record<string, number> = {}
	for (const entry of state.actors.nomads.colonySupports) {
		if (entry.colony !== colony || entry.until <= state.day) continue
		for (const [key, value] of Object.entries(entry.kind === "startup" ? COLONY_SUPPORT : SIGHTSEEING_SUPPORT)) total[key] = (total[key] ?? 0) + value
	}
	return total
}

function yardSpeed({ state, empire }: { state: ModifierQuery["state"]; empire: number }): number {
	return state.actors.nomads.arkships.filter((entry) => entry.empire === empire && entry.modules.includes(ENGINEERING_BAY)).reduce((sum, entry) => sum + (SPINAL.get(entry.spinal)?.buildSpeedMult ?? 0), 0)
}

function modifierSource({ state, scope }: ModifierQuery): ModifierSet {
	if (scope.kind === "empire") {
		const speed = yardSpeed({ state, empire: scope.empire })
		return speed === 0 ? {} : ({ "ship-build-speed": speed } as ModifierSet) // arkship_capital_shipyard station_modifier starbase_shipyard_build_speed_mult 0.50 (00_arkship_spinal_modules.txt:79-82) on the yard of the engineering bay
	}
	if (scope.kind !== "colony") return {}
	const colony = state.colonies[scope.colony]
	if (colony === undefined) return {}
	const support = supportOf({ state, colony: colony.id })
	if (state.actors.nomads.arkships.length === 0) return support as ModifierSet
	const arkship = state.actors.nomads.arkships.find((entry) => entry.body === colony.body)
	if (arkship === undefined) return support as ModifierSet
	const total = {...support, ...sum({ entries: arkship.buildings.flatMap((id) => BUILDINGS.get(id)?.planetModifiers ?? []) }) } as Record<string, number>
	const shipyard = SPINAL.get(arkship.spinal)?.buildSpeedMult ?? 0
	if (shipyard > 0) total["building-speed"] = (total["building-speed"] ?? 0) + shipyard // planet_modifier planet_building_build_speed_mult 0.50 (00_arkship_spinal_modules.txt:84-87)
	if (arkship.compact > 0) total["district-cap"] = (total["district-cap"] ?? 0) + arkship.compact * COMPACT_DISTRICTS
	return total as ModifierSet
}

export const NOMAD_EFFECTS = { harvestMult, modifierSource }
