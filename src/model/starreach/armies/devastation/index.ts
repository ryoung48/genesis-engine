import type { PlanetStatus } from "@/model/starreach/armies/types"
import type { CollateralKillParams, CullParams, DevastationChange, DevastationRef, RemoveParams, RuinParams } from "@/model/starreach/armies/devastation/types"
import { COLONY } from "@/model/starreach/colonies"
import type { ModifierQuery, ModifierSet } from "@/model/starreach/modifiers/types"
import { TABLES } from "@/model/starreach/tables"

const CONSTANTS = TABLES.armies().constants[0]
const POPS_PER_JOB = TABLES.economy().constants[0].popsPerJob

function status({ state, colony }: DevastationRef): PlanetStatus | undefined {
	return state.armies.planets.find((planet) => planet.colony === colony)
}

function of({ state, colony }: DevastationRef): number {
	const planet = status({ state, colony })
	return planet === undefined ? 0 : CONSTANTS.planetHealthMax - planet.health
}

function record({ state, colony }: DevastationRef): PlanetStatus {
	let planet = status({ state, colony })
	if (planet === undefined) {
		planet = { colony, health: CONSTANTS.planetHealthMax, quietDays: 0, popCooldown: 0 }
		state.armies.planets.push(planet)
	}
	return planet
}

function add({ state, colony, amount }: DevastationChange): void {
	if (amount === 0) return
	const planet = record({ state, colony })
	planet.health = Math.min(CONSTANTS.planetHealthMax, Math.max(0, planet.health - amount))
	if (planet.health >= CONSTANTS.planetHealthMax) state.armies.planets = state.armies.planets.filter((entry) => entry !== planet)
}

function damage({ state, colony, amount }: DevastationChange): PlanetStatus {
	const planet = record({ state, colony })
	add({ state, colony, amount })
	planet.quietDays = 0
	return planet
}

function clear({ state, colony }: DevastationRef): void {
	state.armies.planets = state.armies.planets.filter((planet) => planet.colony !== colony)
}

function modifierSource({ state, scope }: ModifierQuery): ModifierSet {
	if (scope.kind !== "colony") return {}
	const share = of({ state, colony: scope.colony }) / CONSTANTS.planetHealthMax
	if (share <= 0) return {}
	const total: Record<string, number> = {}
	for (const { key, value } of CONSTANTS.devastationModifiers) total[key] = (total[key] ?? 0) + value * share
	return total as ModifierSet
}

function cullPops({ colony, amount }: CullParams): void {
	const total = COLONY.totalPops({ groups: colony.groups })
	let cut = 0
	for (const group of colony.groups) {
		const taken = Math.floor((amount * group.count) / total)
		group.count -= taken
		cut += taken
	}
	const rest = colony.groups.find((group) => group.count >= amount - cut)
	if (rest !== undefined) rest.count -= amount - cut
}

function destroyDistrict({ colony, rng }: RemoveParams): void {
	const held = COLONY.DISTRICT_TYPES.filter((district) => colony.districts[district] > 0)
	if (held.length === 0) return
	colony.districts[held[rng.randint(0, held.length - 1)]!] -= 1
}

function destroyBuilding({ colony, rng }: RemoveParams): void {
	if (colony.buildings.length === 0) return
	colony.buildings.splice(rng.randint(0, colony.buildings.length - 1), 1)
}

function ruin({ state, colony, rng }: RuinParams): boolean {
	if (of({ state, colony: colony.id }) < CONSTANTS.planetHealthMax) return false
	const before = colony.buildings.length + COLONY.DISTRICT_TYPES.reduce((sum, district) => sum + colony.districts[district], 0)
	if (rng.random() < CONSTANTS.collateralDamageDestroyDistrictChance) destroyDistrict({ colony, rng })
	if (rng.random() < CONSTANTS.collateralDamageDestroyBuildingChance) destroyBuilding({ colony, rng })
	return colony.buildings.length + COLONY.DISTRICT_TYPES.reduce((sum, district) => sum + colony.districts[district], 0) < before
}

function collateralKill({ colony, damage: dealt, rng }: CollateralKillParams): number {
	const total = COLONY.totalPops({ groups: colony.groups })
	if (total - POPS_PER_JOB < CONSTANTS.collateralDamageGroundCombatSafePops) return 0
	const chance = CONSTANTS.collateralDamageKillPopChance * (dealt / CONSTANTS.planetHealthMax) * (1 + CONSTANTS.extraPopKillMultiplierChance * (total / POPS_PER_JOB))
	if (rng.random() >= chance) return 0
	cullPops({ colony, amount: POPS_PER_JOB })
	return POPS_PER_JOB
}

export const DEVASTATION = { of, status, record, add, damage, clear, modifierSource, cullPops, ruin, collateralKill }
