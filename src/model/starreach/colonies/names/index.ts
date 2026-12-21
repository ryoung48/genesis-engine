import { TEXT } from "@/model/shared/text"
import type { DistrictNameParams } from "@/model/starreach/colonies/names/types"
import { CONDITIONS } from "@/model/starreach/conditions"
import { COLONY_CONTEXT } from "@/model/starreach/sectors/context"
import { TABLES } from "@/model/starreach/tables"
import type { Predicate } from "@/model/starreach/tables/types"

const NAMES = TABLES.colonyNames()
const DISTRICTS = new Map(NAMES.districts.map((row) => [row.id, row]))

function fallback(id: string): string {
	return TEXT.titleCase(TEXT.words(id))
}

function district({
	state,
	colony,
	district: type,
}: DistrictNameParams): string {
	const row = DISTRICTS.get(type)
	if (row === undefined) return fallback(type)
	const context = COLONY_CONTEXT.of({ state, colony: state.colonies[colony]! })
	const holds = (when: Predicate) =>
		CONDITIONS.evaluate({ predicate: when, context })
	const rule = row.variants
		.find((variant) => holds(variant.when))
		?.rules.find((candidate) => holds(candidate.when))
	return rule?.name ?? row.name
}

function zone(id: string): string {
	return NAMES.zones[id] ?? fallback(id)
}

function building(id: string): string {
	return NAMES.buildings[id] ?? fallback(id)
}

export const COLONY_NAMES = { district, zone, building }
