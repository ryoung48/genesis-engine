import { EMPIRE_TYPES } from "@/model/starreach/empire-types"
import type { ModifierSet } from "@/model/starreach/modifiers/types"
import type { SpeciesRights } from "@/model/starreach/pops/types"
import type { HedonistGrowthParams, LivingPermitParams, LivingRightsParams } from "@/model/starreach/pops/living/types"
import { SPECIES } from "@/model/starreach/species"
import { TABLES } from "@/model/starreach/tables"

const ROWS = TABLES.rights().livingStandards
const BY_ID = new Map(ROWS.map((row) => [row.id, row]))
const FALLBACK = "normal"
const NEUTERING = "neutering"
const ASSIMILATION = "assimilation"
const UNDESIRABLE = "undesirable"
const DECADENT = "decadent"
const GROWTH = TABLES.rights().constants[0].decadentGrowth

function has({ id }: { id: string }): boolean {
	return BY_ID.has(id)
}

function factor({ id }: { id: string }): number {
	return BY_ID.get(id)?.aiFactor ?? 0
}

function permits({ state, rights, id }: LivingPermitParams): boolean {
	const row = BY_ID.get(id)
	if (row === undefined) return false
	if (!EMPIRE_TYPES.holds({ state, empire: rights.empire, predicate: row.possible })) return false
	if (row.forbids.includes(rights.citizenship) || rights.citizenship === ASSIMILATION) return false
	return rights.citizenship !== UNDESIRABLE || rights.purge === NEUTERING
}

function best({ state, rights }: LivingRightsParams): string {
	let chosen = FALLBACK
	let factor = 0
	for (const row of ROWS) {
		if (row.aiFactor <= factor || !permits({ state, rights, id: row.id })) continue
		chosen = row.id
		factor = row.aiFactor
	}
	return chosen
}

function modifiers({ rights }: { rights: SpeciesRights }): ModifierSet {
	return TABLES.sumModifiers(BY_ID.get(rights.livingStandard)?.modifiers ?? [])
}

function hedonistGrowth({ state, colony, species }: HedonistGrowthParams): number {
	if (SPECIES.root({ state, species }) !== colony.empire) return 0
	let hedonists = 0
	let pops = 0
	colony.groups.forEach((group, index) => {
		pops += group.count
		const rights = state.rights.find((row) => row.empire === colony.empire && row.species === group.speciesId)
		if (rights?.livingStandard === DECADENT) hedonists += colony.report.unemployed[index] ?? 0
	})
	if (hedonists <= 0 || pops <= 0) return 0
	return GROWTH.floor + GROWTH.proportion * (hedonists / pops)
}

export const LIVING = { has, factor, permits, best, modifiers, hedonistGrowth }
