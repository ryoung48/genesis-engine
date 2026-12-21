import { MODIFIERS } from "@/model/starreach/modifiers"
import { STARBASE_CATALOG } from "@/model/starreach/starbases/catalog"
import type { BaseParams, EmpireParams, SystemParams } from "@/model/starreach/starbases/records/types"
import { RING_RECORDS } from "@/model/starreach/starbases/rings/records" // M33
import type { Starbase } from "@/model/starreach/starbases/types"
import { TABLES } from "@/model/starreach/tables"
import type { Outpost } from "@/model/starreach/territory/outposts/types"

const STAGE_CAPACITY = new Map(TABLES.megastructures().megastructureStages.filter((row) => row.shipyardCapacity > 0).map((row) => [row.id, row.shipyardCapacity]))
const HULL_CAPACITY = new Map(TABLES.ships().hulls.filter((row) => row.shipyardCapacity > 0).map((row) => [row.id as string, row.shipyardCapacity]))

function outpostAt({ state, system }: SystemParams): Outpost | undefined {
	return state.territory.outposts.find((outpost) => outpost.system === system)
}

function baseAt({ state, system }: SystemParams): Starbase | undefined {
	return state.starbases.bases.find((base) => base.system === system)
}

function plain({ system, empire }: Pick<BaseParams, "system" | "empire">): Starbase {
	return { empire, system, level: 0, modules: [], buildings: [], platforms: 0, queue: [], derived: { detection: 0, weaponRange: 0, hangars: [] } }
}

function read({ state, system, empire }: BaseParams): Starbase {
	return baseAt({ state, system }) ?? plain({ system, empire })
}

function ensure({ state, system, empire }: BaseParams): Starbase {
	const known = baseAt({ state, system })
	if (known !== undefined) return known
	const created = plain({ system, empire })
	state.starbases.bases.push(created)
	return created
}

function stationsAt({ state, system, empire }: BaseParams): Starbase[] { // M33 base first, then its orbital rings
	return [read({ state, system, empire }), ...RING_RECORDS.ofSystem({ state, system }).filter((ring) => ring.empire === empire)]
}

function shipyardSlots({ state, system, empire }: BaseParams): number | undefined {
	if (baseAt({ state, system }) === undefined) return undefined
	let total = 0
	for (const station of stationsAt({ state, system, empire })) {
		for (const id of station.modules) total += STARBASE_CATALOG.module({ id })!.shipyardCapacity
		for (const id of station.buildings) total += STARBASE_CATALOG.building({ id })!.shipyardCapacity
	}
	for (const site of state.megastructures.sites) {
		if (site.system === system && site.empire === empire && site.stage !== "") total += STAGE_CAPACITY.get(site.stage) ?? 0
	}
	for (const fleet of state.fleets.fleets) {
		if (fleet.system !== system || fleet.empire !== empire || fleet.travelLeft > 0) continue
		for (const ship of fleet.ships) total += HULL_CAPACITY.get(ship.kind) ?? 0
	}
	return total
}

function ofEmpire({ state, empire }: EmpireParams): Starbase[] {
	return state.starbases.bases.filter((base) => base.empire === empire)
}

function aboveOutpost({ state, empire }: EmpireParams): number {
	return ofEmpire({ state, empire }).filter((base) => base.level > 0).length
}

function ownedSystems({ state, empire }: EmpireParams): number {
	let count = 0
	for (const owner of state.galaxy.systemOwner) if (owner === empire) count += 1
	return count
}

function capacity({ state, empire }: EmpireParams): number {
	const { starbaseCapacityBase, starbaseCapacitySystemMult } = STARBASE_CATALOG.CONSTANTS
	const mods = MODIFIERS.of({ state, scope: { kind: "empire", empire } })
	const flat = starbaseCapacityBase + starbaseCapacitySystemMult * ownedSystems({ state, empire }) + (mods["starbase-capacity"] ?? 0)
	return flat * Math.max(0, 1 + (mods["starbase-capacity-mult"] ?? 0))
}

function over({ state, empire }: EmpireParams): number {
	return Math.max(0, aboveOutpost({ state, empire }) - Math.floor(capacity({ state, empire })))
}

export const STARBASE_RECORDS = { outpostAt, baseAt, read, ensure, stationsAt, shipyardSlots, ofEmpire, aboveOutpost, capacity, over }
