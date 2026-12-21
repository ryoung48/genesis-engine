import type { ModifierEntry } from "@/model/starreach/tables/types"
import type { ModifierQuery, ModifierSet } from "@/model/starreach/modifiers/types"
import { STARBASE_EFFECTS } from "@/model/starreach/starbases/effects"
import type { RingOnly, RingStateParams } from "@/model/starreach/starbases/rings/effects/types"
import { RING_RECORDS } from "@/model/starreach/starbases/rings/records"
import { TABLES } from "@/model/starreach/tables"

const MODULES = new Map(TABLES.rings().ringModules.map((row) => [row.id, row]))
const BUILDINGS = new Map(TABLES.rings().ringBuildings.map((row) => [row.id, row]))

function sumEntries(entries: readonly ModifierEntry[]): ModifierSet {
	const total: Record<string, number> = {}
	for (const entry of entries) total[entry.key] = (total[entry.key] ?? 0) + entry.value
	return total as ModifierSet
}

function planetEntries({ ring }: RingOnly): ModifierEntry[] {
	return [...ring.modules.flatMap((id) => MODULES.get(id)!.planetModifiers), ...ring.buildings.flatMap((id) => BUILDINGS.get(id)!.planetModifiers)]
}

function countryEntries({ ring }: RingOnly): ModifierEntry[] {
	return ring.buildings.flatMap((id) => BUILDINGS.get(id)!.countryModifiers)
}

function jobsOf({ state, ring }: RingStateParams): Record<string, number> {
	const found: Record<string, number> = {}
	for (const id of ring.buildings) {
		const row = BUILDINGS.get(id)!
		for (const [job, amount] of Object.entries(row.planetJobs)) found[job] = (found[job] ?? 0) + amount
		for (const entry of row.conditionalPlanetJobs) {
			if (!STARBASE_EFFECTS.holds({ state, empire: ring.empire, predicate: entry.when })) continue
			for (const [job, amount] of Object.entries(entry.jobs)) found[job] = (found[job] ?? 0) + amount
		}
	}
	return found
}

function refresh({ state, ring }: RingStateParams): void {
	ring.jobs = jobsOf({ state, ring })
}

function modifierSource({ state, scope }: ModifierQuery): ModifierSet {
	if (state.starbases.rings.length === 0) return {}
	if (scope.kind === "empire") return sumEntries(RING_RECORDS.ofEmpire({ state, empire: scope.empire }).flatMap((ring) => countryEntries({ ring })))
	if (scope.kind !== "colony") return {}
	const colony = state.colonies[scope.colony]
	if (colony === undefined) return {}
	const ring = RING_RECORDS.ofBody({ state, body: colony.body })
	return ring === undefined || ring.empire !== colony.empire ? {} : sumEntries(planetEntries({ ring }))
}

export const RING_EFFECTS = { refresh, modifierSource }
