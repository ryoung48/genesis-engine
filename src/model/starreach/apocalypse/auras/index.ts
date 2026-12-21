import { COMBAT } from "@/model/starreach/combat"
import { AURA_PICKS } from "@/model/starreach/apocalypse/aura-picks"
import type { ModifierQuery, ModifierSet } from "@/model/starreach/modifiers/types"
import type { AuraEntry, FieldRef, StateRef } from "@/model/starreach/apocalypse/types"

const TITAN = "titan"

function entriesIn({ state, fleet }: FieldRef): AuraEntry[] {
	const found: AuraEntry[] = []
	for (const other of state.fleets.fleets) {
		if (other.system !== fleet.system || other.travelLeft > 0) continue
		for (const ship of other.ships) {
			if (ship.kind !== TITAN || ship.design < 0) continue
			const id = state.designs[other.empire]!.designs[ship.design]!.aura
			const row = AURA_PICKS.row({ id })
			if (row === undefined) continue
			const reaches = row.side === "friendly" ? other.empire === fleet.empire : COMBAT.hostile({ state, a: other.empire, b: fleet.empire })
			if (reaches) found.push({ id, stack: row.stack, priority: row.priority, side: row.side, owner: other.empire })
		}
	}
	return found
}

function stacked({ entries }: { entries: AuraEntry[] }): AuraEntry[] {
	const best = new Map<string, AuraEntry>()
	for (const entry of entries) {
		const held = best.get(entry.stack)
		if (held === undefined || entry.priority > held.priority) best.set(entry.stack, entry)
	}
	return [...best.values()]
}

function fleetSource({ state, scope }: ModifierQuery): ModifierSet {
	if (scope.kind !== "fleet") return {}
	const fleet = state.fleets.fleets.find((row) => row.id === scope.fleet)
	if (fleet === undefined || fleet.travelLeft > 0) return {}
	const total: ModifierSet = {}
	for (const entry of stacked({ entries: entriesIn({ state, fleet }) })) {
		for (const modifier of AURA_PICKS.row({ id: entry.id })!.modifiers) total[modifier.key as keyof ModifierSet] = (total[modifier.key as keyof ModifierSet] ?? 0) + modifier.value
	}
	return total
}

function clampShields({ state }: StateRef): void {
	const titanSystems = new Set<number>()
	for (const fleet of state.fleets.fleets) if (fleet.travelLeft === 0 && fleet.ships.some((ship) => ship.kind === TITAN)) titanSystems.add(fleet.system)
	if (titanSystems.size === 0) return
	for (const fleet of state.fleets.fleets) {
		if (fleet.travelLeft > 0 || !titanSystems.has(fleet.system)) continue
		const shield = fleetSource({ state, scope: { kind: "fleet", fleet: fleet.id } })["ship-shield"] ?? 0
		if (shield >= 0) continue
		for (const ship of fleet.ships) ship.layers.shield = Math.min(ship.layers.shield, ship.max.shield * (1 + shield))
	}
}

export const TITAN_AURAS = { fleetSource, clampShields }
