import { COLONY } from "@/model/starreach/colonies"
import type { DistrictType } from "@/model/starreach/colonies/types"
import { CONDITIONS } from "@/model/starreach/conditions"
import { MODIFIERS } from "@/model/starreach/modifiers"
import type { ModifierQuery, ModifierSet } from "@/model/starreach/modifiers/types"
import { COLONY_CONTEXT } from "@/model/starreach/sectors/context"
import type { CountRef, PickParams, WeightRef } from "@/model/starreach/sectors/designations/types"
import { SECTOR_RECORDS } from "@/model/starreach/sectors/records"
import { TABLES } from "@/model/starreach/tables"
import type { StepParams } from "@/model/starreach/tick/registry/types"

const ROWS = TABLES.designations().designations
const ASCENSION_SCALE = TABLES.traditions().constants[0].planetAscensionModifierScale
const EFFECTS = new Map(ROWS.map((row) => [row.id, TABLES.sumModifiers(row.modifiers)]))

function freeDistricts({ state, colony }: PickParams): Record<DistrictType, number> {
	const caps = COLONY.districtCaps({ state, colony: colony.id })
	const free = {} as Record<DistrictType, number>
	for (const district of COLONY.DISTRICT_TYPES) free[district] = Math.max(0, caps[district] - colony.districts[district])
	return free
}

function countOf({ colony, free, term }: CountRef): number {
	if (term.kind === "buildings") return colony.buildings.filter((building) => building.id === term.id).length
	const district = term.id as DistrictType
	return term.kind === "districts" ? colony.districts[district] : free[district]
}

function weightOf({ colony, free, row, context }: WeightRef): number {
	let total = CONDITIONS.weight({ weight: row.weight, context })
	for (const term of row.weight.counts) total += term.mult * countOf({ colony, free, term })
	return total
}

function pick({ state, colony }: PickParams): string {
	const context = COLONY_CONTEXT.of({ state, colony })
	const chosen = SECTOR_RECORDS.ofColony({ state, colony: colony.id })?.chosen ?? ""
	if (chosen !== "" && CONDITIONS.evaluate({ predicate: ROWS.find((row) => row.id === chosen)!.potential, context })) return chosen
	const free = freeDistricts({ state, colony })
	let best = ""
	let bestWeight = Number.NEGATIVE_INFINITY
	for (const row of ROWS) {
		if (!CONDITIONS.evaluate({ predicate: row.potential, context })) continue
		const weight = weightOf({ colony, free, row, context })
		if (weight > bestWeight) {
			best = row.id
			bestWeight = weight
		}
	}
	return best
}

function month({ state }: StepParams): void {
	for (const colony of state.colonies) {
		const record = SECTOR_RECORDS.ofColony({ state, colony: colony.id })
		if (!record) continue
		record.designation = pick({ state, colony })
		if (record.chosen !== record.designation) record.chosen = ""
	}
}

function modifierSource({ state, scope }: ModifierQuery): ModifierSet {
	if (scope.kind !== "colony") return {}
	const designation = SECTOR_RECORDS.ofColony({ state, colony: scope.colony })?.designation ?? ""
	const effects = EFFECTS.get(designation) ?? {}
	const entry = state.colonies[scope.colony]
	if (entry === undefined || entry.ascensionTier === 0) return effects as ModifierSet
	const effect = MODIFIERS.of({ state, scope: { kind: "empire", empire: entry.empire } })["ascension-effect"] ?? 0
	const scale = 1 + entry.ascensionTier * ASCENSION_SCALE * (1 + effect)
	return Object.fromEntries(Object.entries(effects).map(([key, value]) => [key, value * scale])) as ModifierSet
}

export const DESIGNATIONS = { pick, month, modifierSource }
