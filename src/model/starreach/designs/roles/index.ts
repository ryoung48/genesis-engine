import { PREREQUISITES } from "@/model/starreach/colonies/prerequisites"
import { COMPONENTS } from "@/model/starreach/designs/components"
import type { PickParams, RoleAvailableParams, RoleSlot, ShareList, SharesParams } from "@/model/starreach/designs/roles/types"
import { TABLES } from "@/model/starreach/tables"
import type { ShipRole } from "@/model/starreach/tables/types"

const FALLBACK_ROLE: ShipRole = "gunship"
const DOCTRINES = TABLES.ships().doctrines
const DEFICIT_EPSILON = 1e-9

function roleAvailable({ state, empire, hull, role }: RoleAvailableParams): boolean {
	if (role === FALLBACK_ROLE) return true
	const row = COMPONENTS.hull({ id: hull }).roles.find((entry) => entry.role === role)
	return row !== undefined && PREREQUISITES.met({ state, empire, techs: row.prerequisites })
}

function shares({ state, empire, hull, doctrine }: SharesParams): ShareList {
	const row = DOCTRINES.find((entry) => entry.id === doctrine)!.roles.find((entry) => entry.hull === hull)
	const merged = new Map<ShipRole, number>()
	for (const { role, share } of row?.shares ?? [{ role: FALLBACK_ROLE, share: 1 }]) {
		const used = roleAvailable({ state, empire, hull, role }) ? role : FALLBACK_ROLE
		merged.set(used, (merged.get(used) ?? 0) + share)
	}
	return [...merged].map(([role, share]) => ({ role, share }))
}

function pick({ slots }: PickParams): RoleSlot | undefined {
	const total = slots.reduce((sum, slot) => sum + slot.issued, 0)
	let best: RoleSlot | undefined
	let bestDeficit = Number.NEGATIVE_INFINITY
	for (const slot of slots) {
		const deficit = slot.share * (total + 1) - slot.issued
		if (deficit > bestDeficit + DEFICIT_EPSILON) {
			best = slot
			bestDeficit = deficit
		}
	}
	return best
}

export const DESIGN_ROLES = { FALLBACK_ROLE, shares, pick }
