import type { ActiveCraft, DefenderParams, DefenseParams, InterceptParams, ShipRef } from "@/model/starreach/combat/craft/types"
import { COMPONENTS } from "@/model/starreach/designs/components"

function activeOf({ ship }: ShipRef): ActiveCraft[] {
	const active: ActiveCraft[] = []
	for (const pool of ship.craft) {
		const row = COMPONENTS.craft({ id: pool.component })
		if (pool.launchLeft > 0) {
			pool.launchLeft -= 1
			continue
		}
		if (pool.alive > 0) active.push({ pool, row })
	}
	return active
}

function regenerate({ ship }: ShipRef): void {
	for (const pool of ship.craft) {
		const row = COMPONENTS.craft({ id: pool.component })
		pool.alive = Math.min(pool.capacity, pool.alive + (pool.capacity / row.count) * row.regen)
	}
}

function restore({ ship }: ShipRef): void {
	for (const pool of ship.craft) {
		pool.alive = pool.capacity
		pool.launchLeft = COMPONENTS.craft({ id: pool.component }).launchTime
	}
}

function pointDefense({ state, fleets, empire }: DefenseParams): number {
	let total = 0
	for (const fleet of fleets) {
		if (fleet.empire !== empire || fleet.role !== "military") continue
		for (const ship of fleet.ships) {
			if (ship.design < 0) continue
			for (const group of state.designs[empire]!.designs[ship.design]!.weapons) {
				const weapon = COMPONENTS.weapon({ id: group.component })
				if (weapon.size !== "point-defense") continue
				total += group.count * COMPONENTS.averageDamage({ weapon }) * weapon.accuracy * (COMPONENTS.TICKS_PER_DAY / weapon.cooldown)
			}
		}
	}
	return total
}

function defenderOf({ hit }: DefenderParams): number {
	if (hit.target.kind === "arkship") return hit.target.arkship.empire // M37b
	if (hit.target.kind === "waystation") return hit.target.station.empire // M38g
	return hit.target.kind === "ship" ? hit.target.fleet.empire : hit.target.outpost.empire
}

function intercept({ hits, capacity }: InterceptParams): void {
	const load = new Map<number, number>()
	for (const hit of hits) {
		if (hit.guided === null) continue
		const defender = defenderOf({ hit })
		load.set(defender, (load.get(defender) ?? 0) + hit.guided.health)
	}
	for (const hit of hits) {
		if (hit.guided === null) continue
		const defender = defenderOf({ hit })
		const fraction = Math.min(1, (capacity.get(defender) ?? 0) / load.get(defender)!)
		hit.damage *= 1 - fraction
		if (hit.guided.pool !== null) hit.guided.pool.alive *= 1 - fraction
	}
}

export const CRAFT = { activeOf, regenerate, restore, pointDefense, intercept }
