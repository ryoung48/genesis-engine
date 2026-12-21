import { BODIES } from "@/model/starreach/generation/bodies"
import { RELATIONS } from "@/model/starreach/diplomacy/relations"
import { MODIFIERS } from "@/model/starreach/modifiers"
import { NOMAD_LEVELS } from "@/model/starreach/nomads/levels"
import type { CapacityParams, CollectParams, LocalParams, StationRef } from "@/model/starreach/nomads/stockpile/types"
import type { Arkship, StateRef, Waystation } from "@/model/starreach/nomads/types"
import { PROGRESSION } from "@/model/starreach/leaders/progression"
import { TABLES } from "@/model/starreach/tables"

const TABLE = TABLES.nomads()
const C = TABLE.constants[0]
const DEPOSITS = new Map(TABLES.deposits().deposits.map((row) => [row.id, row]))
const MODULES = new Map(TABLE.waystationModules.map((row) => [row.id, row]))
const LEVELS = new Map(TABLE.waystationLevels.map((row) => [row.id, row]))
const DAYS_PER_MONTH = PROGRESSION.DAYS_PER_YEAR / 12

function capacity({ state, station, resource }: CapacityParams): number {
	const added = station.modules.reduce((sum, id) => sum + (MODULES.get(id)!.stockpile[resource] ?? 0), 0) // 00_waystation_modules.txt starbase_stockpile_<resource>_capacity_add
	return added * Math.max(0, 1 + (MODIFIERS.of({ state, scope: { kind: "empire", empire: station.empire } })["waystation-stockpile-capacity"] ?? 0)) // ascension_perks/00_ascension_perks.txt:1491 starbase_stockpile_capacity_mult
}

function networkMult({ state, station }: StationRef): number {
	const owner = state.galaxy.systemOwner[station.system]!
	if (owner === -1 || owner === station.empire || RELATIONS.holds({ state, kind: "waystation", from: owner, to: station.empire }) || RELATIONS.holds({ state, kind: "waystation", from: station.empire, to: owner })) return 1
	return 1 + C.networkPenaltyMult // 00_waystation_modules.txt station_gatherers_<resource>_produces_mult -25% unless benefits_from_waystation_network
}

function fill({ state, station }: StationRef): void {
	const collected = new Set(station.modules.flatMap((id) => MODULES.get(id)!.collects))
	const mult = (1 + LEVELS.get(station.level)!.collectedMult) * networkMult({ state, station }) // 05_waystation_levels.txt starbase_collected_system_resources_mult
	for (const body of BODIES.ofSystem({ state, system: station.system })) {
		for (const id of state.worlds.deposits.deposits[body] ?? []) {
			for (const [resource, amount] of Object.entries(DEPOSITS.get(id)?.produces ?? {})) {
				if (!collected.has(resource)) continue
				station.stockpile[resource] = Math.min(capacity({ state, station, resource }), (station.stockpile[resource] ?? 0) + amount * mult)
			}
		}
	}
}

function stored({ station }: { station: Waystation }): number {
	return Object.values(station.stockpile).reduce((sum, amount) => sum + amount, 0)
}

function fillShare({ state, station }: StationRef): number {
	const room = Object.keys(station.stockpile).reduce((sum, resource) => sum + capacity({ state, station, resource }), 0)
	return room === 0 ? 0 : stored({ station }) / room
}

function hasStock({ station }: { station: Waystation }): boolean {
	return stored({ station }) > 0
}

function stationHere({ state, arkship }: LocalParams): Waystation | undefined {
	return state.actors.nomads.waystations.find((station) => station.empire === arkship.empire && station.system === arkship.system && hasStock({ station }))
}

function rate({ arkship }: { arkship: Arkship }): number {
	return C.stockpileCollectionRate + NOMAD_LEVELS.of({ level: arkship.level }).collectionRate // defines:1948 STARBASE_STOCKPILE_COLLECTION_RATE plus ship_starbase_stockpile_collection_rate_add (29_nomads_dlc_ships.txt:178,301,432)
}

function collect({ state, arkship }: CollectParams): void {
	const station = stationHere({ state, arkship })
	if (station === undefined) {
		arkship.collectDone = -1
		return
	}
	arkship.collectDone = Math.max(0, arkship.collectDone) + DAYS_PER_MONTH
	if (arkship.collectDone < C.stockpileCollectDays) return // @collect_waystation_stockpile_required_progress
	const stock = state.stockpiles[arkship.empire]!.resources
	const room = rate({ arkship })
	for (const [resource, amount] of Object.entries(station.stockpile)) {
		const taken = Math.min(amount, room)
		station.stockpile[resource] = amount - taken
		stock[resource as keyof typeof stock] += taken
	}
	arkship.collectDone = -1
}

function month({ state }: StateRef): void {
	for (const station of state.actors.nomads.waystations) fill({ state, station })
	for (const arkship of state.actors.nomads.arkships) if (arkship.collectDone >= 0 && !arkship.disabled) collect({ state, arkship })
}

export const NOMAD_STOCKPILE = { month, stationHere, hasStock, fillShare, rate }
