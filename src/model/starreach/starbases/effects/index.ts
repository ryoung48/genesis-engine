import { CONDITIONS } from "@/model/starreach/conditions"
import { COMBAT } from "@/model/starreach/combat"
import type { ModifierEntry } from "@/model/starreach/tables/types"
import type { ModifierQuery, ModifierSet } from "@/model/starreach/modifiers/types"
import { OFFERS } from "@/model/starreach/research/offers"
import { STARBASE_CATALOG } from "@/model/starreach/starbases/catalog"
import type {
	BaseStateParams,
	HoldsParams,
	StationFieldParams,
	SystemStationParams,
} from "@/model/starreach/starbases/effects/types"
import type { GameState } from "@/model/starreach/state/types"
import { STARBASE_RECORDS } from "@/model/starreach/starbases/records"
import type { Starbase, StarbaseDerived } from "@/model/starreach/starbases/types"
import type {
	StarbaseBuildingRow,
	StarbaseConditionalModifiers,
	StarbaseModuleRow,
	StarbaseStationBonus,
} from "@/model/starreach/tables/types"

function holds({ state, empire, predicate }: HoldsParams): boolean {
	if (predicate.op === "const") return predicate.value
	return CONDITIONS.evaluate({ predicate, context: OFFERS.context({ state, empire }) })
}

function moduleRows(starbase: Starbase): StarbaseModuleRow[] {
	return starbase.modules.map((id) => STARBASE_CATALOG.module({ id })!)
}

function buildingRows(starbase: Starbase): StarbaseBuildingRow[] {
	return starbase.buildings.map((id) => STARBASE_CATALOG.building({ id })!)
}

function stationBonuses(starbase: Starbase): StarbaseStationBonus[] {
	return [...moduleRows(starbase).flatMap((row) => row.station), ...buildingRows(starbase).flatMap((row) => row.station)]
}

function stationTotal({ state, starbase, field }: StationFieldParams): number {
	const arrays = starbase.modules.filter((id) => id === "detection-array").length
	let total = 0
	for (const bonus of stationBonuses(starbase)) {
		if (bonus[field] === 0) continue
		if (bonus.needsModule !== "" && !starbase.modules.includes(bonus.needsModule)) continue
		if (!holds({ state, empire: starbase.empire, predicate: bonus.when })) continue
		total += bonus[field] * (bonus.perArrays > 0 ? Math.floor(arrays / bonus.perArrays) : 1)
	}
	return total
}

function hangarCraft({ state, starbase }: BaseStateParams): string[] {
	const slots = STARBASE_RECORDS.stationsAt({ state, system: starbase.system, empire: starbase.empire }).reduce((sum, station) => sum + moduleRows(station).reduce((inner, row) => inner + row.hangars, 0), 0) // M33 ring hangars
	if (slots === 0) return []
	const craft = STARBASE_CATALOG.bestCraft({ state, empire: starbase.empire })
	return craft === undefined ? [] : Array.from({ length: slots }, () => craft.id)
}

function derivedOf({ state, starbase }: BaseStateParams): StarbaseDerived {
	return {
		detection: stationTotal({ state, starbase, field: "detection" }),
		weaponRange: stationTotal({ state, starbase, field: "weaponRange" }),
		hangars: hangarCraft({ state, starbase }),
	}
}

function derive({ state, starbase }: BaseStateParams): void {
	starbase.derived = derivedOf({ state, starbase })
	const base = STARBASE_RECORDS.baseAt({ state, system: starbase.system }) // M33 combat reads the system base, so a ring refreshes it too
	if (base !== undefined && base !== starbase) base.derived = derivedOf({ state, starbase: base })
}

function conditionalEntries({ state, starbase, rows }: { state: BaseStateParams["state"]; starbase: Starbase; rows: StarbaseConditionalModifiers[] }): ModifierEntry[] {
	const found: ModifierEntry[] = []
	for (const row of rows) {
		if (row.needsBuilding !== "" && !starbase.buildings.includes(row.needsBuilding)) continue
		if (holds({ state, empire: starbase.empire, predicate: row.when })) found.push(...row.modifiers)
	}
	return found
}

function sumEntries(entries: readonly ModifierEntry[]): ModifierSet {
	const total: Record<string, number> = {}
	for (const entry of entries) total[entry.key] = (total[entry.key] ?? 0) + entry.value
	return total as ModifierSet
}

function countryEntries({ state, starbase }: BaseStateParams): ModifierEntry[] {
	const found: ModifierEntry[] = []
	for (const row of buildingRows(starbase)) {
		found.push(...row.countryModifiers)
		found.push(...conditionalEntries({ state, starbase, rows: row.conditionalCountryModifiers }))
	}
	return found
}

function systemEntries({ state, starbase }: BaseStateParams): ModifierEntry[] {
	const found: ModifierEntry[] = []
	for (const row of moduleRows(starbase)) {
		found.push(...row.systemModifiers)
		found.push(...conditionalEntries({ state, starbase, rows: row.conditionalSystemModifiers }))
	}
	for (const row of buildingRows(starbase)) {
		found.push(...row.systemModifiers)
		found.push(...conditionalEntries({ state, starbase, rows: row.conditionalSystemModifiers }))
	}
	return found
}

function systemStationMult({ state, system, kind }: SystemStationParams): number {
	const starbase = STARBASE_RECORDS.baseAt({ state, system })
	if (starbase === undefined) return 0
	return sumEntries(systemEntries({ state, starbase }))[`station-output:${kind}`] ?? 0
}

function auraEntries({ starbase, side }: { starbase: Starbase; side: "hostile" | "friendly" }): ModifierEntry[] {
	const found: ModifierEntry[] = []
	for (const row of buildingRows(starbase)) if (row.aura.side === side) found.push(...row.aura.modifiers)
	return found
}

function countrySource({ state, scope }: ModifierQuery): ModifierSet {
	if (scope.kind !== "empire") return {}
	const entries: ModifierEntry[] = []
	for (const starbase of STARBASE_RECORDS.ofEmpire({ state, empire: scope.empire })) {
		if (starbase.buildings.length > 0) entries.push(...countryEntries({ state, starbase }))
	}
	return sumEntries(entries)
}

function colonySource({ state, scope }: ModifierQuery): ModifierSet {
	if (scope.kind !== "colony") return {}
	const colony = state.colonies[scope.colony]
	if (colony === undefined) return {}
	const starbase = STARBASE_RECORDS.baseAt({ state, system: colony.system })
	if (starbase === undefined || starbase.empire !== colony.empire || starbase.buildings.length === 0) return {}
	const entries = systemEntries({ state, starbase }).filter((entry) => !entry.key.startsWith("station-output:"))
	return sumEntries(entries)
}

function fleetSource({ state, scope }: ModifierQuery): ModifierSet {
	if (scope.kind !== "fleet") return {}
	const fleet = state.fleets.fleets.find((row) => row.id === scope.fleet)
	if (fleet === undefined || fleet.travelLeft > 0) return {}
	const starbase = STARBASE_RECORDS.baseAt({ state, system: fleet.system })
	if (starbase === undefined || starbase.buildings.length === 0) return {}
	if (starbase.empire === fleet.empire) return sumEntries(auraEntries({ starbase, side: "friendly" }))
	if (!COMBAT.hostile({ state, a: starbase.empire, b: fleet.empire })) return {}
	return sumEntries(auraEntries({ starbase, side: "hostile" }))
}

function clampShields({ state }: { state: GameState }): void {
	for (const fleet of state.fleets.fleets) {
		if (fleet.travelLeft > 0) continue
		const starbase = STARBASE_RECORDS.baseAt({ state, system: fleet.system })
		if (starbase === undefined || starbase.empire === fleet.empire || starbase.buildings.length === 0) continue
		const shield = fleetSource({ state, scope: { kind: "fleet", fleet: fleet.id } })["ship-shield"] ?? 0
		if (shield >= 0) continue
		for (const ship of fleet.ships) ship.layers.shield = Math.min(ship.layers.shield, ship.max.shield * (1 + shield))
	}
}

function modifierSource(query: ModifierQuery): ModifierSet {
	switch (query.scope.kind) {
		case "empire":
			return countrySource(query)
		case "colony":
			return colonySource(query)
		case "fleet":
			return fleetSource(query)
		default:
			return {}
	}
}

export const STARBASE_EFFECTS = { holds, derive, systemStationMult, clampShields, modifierSource }
