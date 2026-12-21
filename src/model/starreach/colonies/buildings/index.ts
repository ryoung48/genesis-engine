import type {
	AllowedParams,
	CapBonusParams,
	GrowthPointsParams,
	UpgradeParams,
} from "@/model/starreach/colonies/buildings/types"
import { CONDITIONS } from "@/model/starreach/conditions"
import { OFFERS } from "@/model/starreach/research/offers"
import { ZONES } from "@/model/starreach/colonies/zones"
import type { ModifierQuery, ModifierSet } from "@/model/starreach/modifiers/types"
import { TABLES } from "@/model/starreach/tables"
import type { EconomyBuilding } from "@/model/starreach/tables/types"

const BUILDINGS_BY_ID = new Map<string, EconomyBuilding>(TABLES.economy().buildings.map((building) => [building.id, building]))
const EFFECTS = new Map<string, Record<string, number>>(
	TABLES.economy()
		.buildings.filter((building) => building.modifiers.length > 0)
		.map((building) => [building.id, TABLES.sumModifiers(building.modifiers)]),
)
const CAPITAL_PRODUCTIVITY = TABLES.economy().capitalProductivity
const UPGRADE_TARGETS = new Set<string>(TABLES.economy().buildings.flatMap((building) => building.upgrades))

function row(id: string): EconomyBuilding | undefined {
	return BUILDINGS_BY_ID.get(id)
}

function upgradeOnly(id: string): boolean {
	return UPGRADE_TARGETS.has(id)
}

function allowed({ zone, building }: AllowedParams): boolean {
	const zoneRow = ZONES.row(zone)
	const buildingRow = BUILDINGS_BY_ID.get(building)
	if (!zoneRow || !buildingRow) return false
	return buildingRow.sets.some((set) => zoneRow.buildingSets.includes(set))
}

function upgrades({ from, to }: UpgradeParams): boolean {
	return BUILDINGS_BY_ID.get(from)?.upgrades.includes(to) ?? false
}

function capBonus({ colony, district }: CapBonusParams): number {
	let total = 0
	for (const built of colony.buildings) total += BUILDINGS_BY_ID.get(built.id)?.districtCapAdd[district] ?? 0
	return total
}

function conditionalUpkeep({ state, colony }: GrowthPointsParams): Record<string, number> {
	const total: Record<string, number> = {}
	let context: ReturnType<typeof OFFERS.context> | undefined
	for (const built of colony.buildings) {
		for (const term of BUILDINGS_BY_ID.get(built.id)?.conditionalUpkeep ?? []) {
			context ??= OFFERS.context({ state, empire: colony.empire })
			if (!CONDITIONS.evaluate({ predicate: term.when, context })) continue
			for (const [resource, amount] of Object.entries(term.upkeep)) total[resource] = (total[resource] ?? 0) + amount
		}
	}
	return total
}

function growthPoints({ state, colony }: GrowthPointsParams): number {
	let total = 0
	let context: ReturnType<typeof OFFERS.context> | undefined
	for (const built of colony.buildings) {
		for (const term of BUILDINGS_BY_ID.get(built.id)?.growth ?? []) {
			context ??= OFFERS.context({ state, empire: colony.empire })
			if (CONDITIONS.evaluate({ predicate: term.when, context })) total += term.amount
		}
	}
	return total
}

function modifierSource({ state, scope }: ModifierQuery): ModifierSet {
	if (scope.kind !== "colony") return {}
	const colony = state.colonies[scope.colony]
	if (colony === undefined) return {}
	const total: Record<string, number> = {}
	for (const built of colony.buildings) {
		for (const [key, value] of Object.entries(EFFECTS.get(built.id) ?? {})) total[key] = (total[key] ?? 0) + value
	}
	const researched = state.techs[colony.empire] ?? []
	const productivity = CAPITAL_PRODUCTIVITY.findLast((row) => colony.capitalTier >= row.minTier && researched.includes(row.tech))
	if (productivity !== undefined) total["job-output:all"] = (total["job-output:all"] ?? 0) + productivity.workforce
	return total as ModifierSet
}

export const BUILDINGS = { row, upgradeOnly, allowed, upgrades, capBonus, growthPoints, conditionalUpkeep, modifierSource }
