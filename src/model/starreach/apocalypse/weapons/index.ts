import { CONDITIONS } from "@/model/starreach/conditions"
import { OFFERS } from "@/model/starreach/research/offers"
import { TABLES } from "@/model/starreach/tables"
import type { PlanetKillerRow, PlanetKillerWeapon } from "@/model/starreach/tables/types"
import type { EmpireRef, WeaponIdRef, WeaponRef, WithinRef } from "@/model/starreach/apocalypse/types"

const ROWS = new Map<PlanetKillerWeapon, PlanetKillerRow>(TABLES.apocalypse().weapons.map((row) => [row.weapon, row]))
const COLOSSUS_HULL = "colossus"

function row({ weapon }: { weapon: PlanetKillerWeapon }): PlanetKillerRow | undefined {
	return ROWS.get(weapon)
}

function unlocked({ state, empire, row: entry }: WeaponRef): boolean {
	if (entry.hull !== COLOSSUS_HULL) return false
	if (entry.tech !== "") return state.techs[empire]!.includes(entry.tech)
	return entry.perk !== "" && OFFERS.context({ state, empire }).ascensionPerks.includes(entry.perk)
}

function available({ state, empire }: EmpireRef): PlanetKillerRow[] {
	return [...ROWS.values()].filter((entry) => unlocked({ state, empire, row: entry }))
}

function weight({ state, empire, row: entry }: WeaponRef): number {
	return CONDITIONS.weight({ weight: entry.weight, context: OFFERS.context({ state, empire }) })
}

function choices({ state, empire }: EmpireRef): PlanetKillerRow[] {
	const context = OFFERS.context({ state, empire })
	return [...ROWS.values()].filter((entry) => entry.tech !== "" && CONDITIONS.evaluate({ predicate: entry.choice, context }))
}

function favourite({ state, empire }: EmpireRef): PlanetKillerWeapon | undefined {
	return [...choices({ state, empire })].sort((a, b) => weight({ state, empire, row: b }) - weight({ state, empire, row: a }) || a.id.localeCompare(b.id))[0]?.weapon
}

function best({ state, empire }: EmpireRef): PlanetKillerRow | undefined {
	return [...available({ state, empire })].sort((a, b) => weight({ state, empire, row: b }) - weight({ state, empire, row: a }) || a.id.localeCompare(b.id))[0]
}

function holds({ state, empire, weapon }: WeaponIdRef): boolean {
	const entry = ROWS.get(weapon)
	return entry !== undefined && unlocked({ state, empire, row: entry })
}

function firedWithin({ state, empire, days }: WithinRef): number {
	return state.apocalypse.shots.filter((shot) => shot.empire === empire && state.day - shot.day <= days).length
}

export const PLANET_KILLERS = { ROWS, row, unlocked, available, weight, choices, favourite, best, holds, firedWithin }
