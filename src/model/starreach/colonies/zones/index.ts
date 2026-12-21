import { PREREQUISITES } from "@/model/starreach/colonies/prerequisites"
import type { ZoneSlot } from "@/model/starreach/colonies/types"
import type { FitsParams, FreeSlotsParams, SlotOpenParams } from "@/model/starreach/colonies/zones/types"
import { TABLES } from "@/model/starreach/tables"
import type { EconomyZone, EconomyZoneSlot } from "@/model/starreach/tables/types"

const ZONES_BY_ID = new Map<string, EconomyZone>(TABLES.economy().zones.map((zone) => [zone.id, zone]))
const SLOTS_BY_ID = new Map<string, EconomyZoneSlot>(TABLES.economy().zoneSlots.map((slot) => [slot.id, slot]))

function row(id: string): EconomyZone | undefined {
	return ZONES_BY_ID.get(id)
}

function slotRow(slot: ZoneSlot): EconomyZoneSlot {
	return SLOTS_BY_ID.get(slot)!
}

function slotOpen({ state, colony, slot }: SlotOpenParams): boolean {
	const entry = slotRow(slot)
	if (entry.needsUpgradedCapital && colony.capitalTier < 1) return false
	return PREREQUISITES.met({ state, empire: colony.empire, techs: entry.prerequisites })
}

function fits({ slot, zone }: FitsParams): boolean {
	const entry = ZONES_BY_ID.get(zone)
	if (!entry) return false
	return slotRow(slot).zoneSets.some((set) => entry.zoneSets.includes(set))
}

function freeBuildingSlots({ colony }: FreeSlotsParams): number {
	let free = 0
	for (const slot of Object.keys(colony.zones) as ZoneSlot[]) {
		const zone = ZONES_BY_ID.get(colony.zones[slot])
		if (!zone) continue
		const used =
			colony.buildings.filter((building) => building.slot === slot).length +
			colony.queue.filter((item) => item.kind === "building" && item.slot === slot).length
		free += Math.max(0, zone.maxBuildings - used)
	}
	return free
}

export const ZONES = { row, slotRow, slotOpen, fits, freeBuildingSlots }
