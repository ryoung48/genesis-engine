import { TEXT } from "@/model/shared/text"
import { CELLS } from "@/model/starreach/panels/cells"
import { PARTS } from "@/model/starreach/panels/parts"
import type { PartGroup } from "@/model/starreach/panels/parts/types"
import { STARBASE_CATALOG } from "@/model/starreach/starbases/catalog"
import { STARBASE_DEFENSE } from "@/model/starreach/starbases/defense"
import { STARBASE_RECORDS } from "@/model/starreach/starbases/records"
import type { SystemParams } from "@/model/starreach/starbases/records/types"
import type { CountParams, StationDetails, StationRef, StationSection } from "./types"

function counted({ ids }: CountParams): PartGroup[] {
	const counts = new Map<string, number>()
	for (const id of ids) counts.set(id, (counts.get(id) ?? 0) + 1)
	return Array.from(counts, ([component, count]) => ({ component, count }))
}

function slots({ starbase }: StationRef) {
	const level = STARBASE_CATALOG.levelOf({ starbase })
	return [
		["Level", TEXT.words(level.id)],
		["Module slots", starbase.modules.length + " of " + level.moduleSlots],
		["Building slots", starbase.buildings.length + " of " + level.buildingSlots],
	] as const
}

function sections({ starbase }: StationRef): StationSection[] {
	return [
		{ heading: "Modules", parts: counted({ ids: starbase.modules }).map(PARTS.module) },
		{ heading: "Buildings", parts: counted({ ids: starbase.buildings }).map(PARTS.building) },
		{
			heading: "Under construction",
			parts: starbase.queue.map((order, index) => ({
				id: order.kind + "-" + order.target + "-" + index,
				name: TEXT.words(order.target),
				slot: order.kind,
				count: 1,
				modifiers: {},
				lines: [{ label: "Days left", value: CELLS.number(order.remaining) }],
			})),
		},
	].filter((section) => section.parts.length > 0)
}

function ofRing({ starbase }: StationRef): StationDetails {
	return { condition: [], stats: PARTS.lines([...slots({ starbase })]), sections: sections({ starbase }) }
}

function ofSystem({ state, system }: SystemParams): StationDetails | null {
	const outpost = STARBASE_RECORDS.outpostAt({ state, system })
	if (outpost === undefined) return null
	const starbase = STARBASE_RECORDS.baseAt({ state, system })
	const max = STARBASE_DEFENSE.maxOf({ state, outpost })
	const weapons = new Map<string, number>()
	for (const { component, count } of outpost.weapons) weapons.set(component, (weapons.get(component) ?? 0) + count)
	const armed = { heading: "Weapons", parts: Array.from(weapons, ([component, count]) => PARTS.weapon({ component, count })) }
	return {
		condition: [
			{ layer: "hull" as const, current: outpost.hp, max: max.hull },
			{ layer: "armor" as const, current: outpost.armor, max: max.armor },
		].filter((row) => row.max > 0),
		stats: PARTS.lines(starbase === undefined ? [] : [
			...slots({ starbase }),
			["Defense platforms", starbase.platforms + " of " + STARBASE_CATALOG.platformCapacity({ starbase })],
		]),
		sections: [...(starbase === undefined ? [] : sections({ starbase })), ...(armed.parts.length > 0 ? [armed] : [])],
	}
}

export const STARBASE_INFO = { ofSystem, ofRing }
