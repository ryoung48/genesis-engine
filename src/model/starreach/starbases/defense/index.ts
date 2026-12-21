import { COMBAT } from "@/model/starreach/combat"
import { DESIGNER } from "@/model/starreach/designs"
import { COMPONENTS } from "@/model/starreach/designs/components"
import type { Layers } from "@/model/starreach/designs/layers/types"
import type { WeaponGroup } from "@/model/starreach/designs/stats/types"
import { MEGASTRUCTURE_CITADELS } from "@/model/starreach/megastructures/citadels" // M47
import { MODIFIERS } from "@/model/starreach/modifiers"
import { STARBASE_CATALOG } from "@/model/starreach/starbases/catalog"
import type { BaseRef } from "@/model/starreach/starbases/catalog/types"
import type {
	BaseStateParams,
	GrowParams,
	OutpostParams,
	RepairParams,
} from "@/model/starreach/starbases/defense/types"
import { STARBASE_EFFECTS } from "@/model/starreach/starbases/effects"
import { STARBASE_RECORDS } from "@/model/starreach/starbases/records"

function maxLayers({ starbase }: BaseRef): Layers {
	const level = STARBASE_CATALOG.levelOf({ starbase })
	let hullMult = 1
	let armorMult = 1
	for (const id of starbase.modules) {
		const row = STARBASE_CATALOG.module({ id })!
		hullMult += row.hullMult
		armorMult += row.armorMult
	}
	return {
		shield: 0,
		armor: level.armor * armorMult,
		hull: level.hp * hullMult + starbase.platforms * STARBASE_CATALOG.PLATFORM.hp,
	}
}

function maxOf({ state, outpost }: OutpostParams): Layers {
	const stations = STARBASE_RECORDS.stationsAt({ state, system: outpost.system, empire: outpost.empire }) // M33 orbital rings add their own layers
	const mods = MODIFIERS.of({ state, scope: { kind: "empire", empire: outpost.empire } })
	const citadels = MEGASTRUCTURE_CITADELS.layersAt({ state, system: outpost.system, empire: outpost.empire }) // M47 deep space citadels add their own layers
	let armor = citadels.armor
	let hull = citadels.hull
	for (const starbase of stations) {
		const layers = maxLayers({ starbase })
		const platformHull = starbase.platforms * STARBASE_CATALOG.PLATFORM.hp
		armor += layers.armor
		hull += layers.hull - platformHull + platformHull * Math.max(0, 1 + (mods["platform-hull"] ?? 0))
	}
	return { shield: 0, armor, hull: hull * Math.max(0, 1 + (mods["station-hull"] ?? 0)) }
}

function weapons({ state, starbase }: BaseStateParams): WeaponGroup[] {
	const groups: WeaponGroup[] = []
	const unlocked = COMPONENTS.available({ state, empire: starbase.empire }).weapons
	const armament = DESIGNER.current({ state, empire: starbase.empire, hull: "corvette" })
	for (const station of STARBASE_RECORDS.stationsAt({ state, system: starbase.system, empire: starbase.empire })) { // M33 rings fire with the system outpost
		for (const id of station.modules) {
			const row = STARBASE_CATALOG.module({ id })!
			if (row.weaponLine === "" || row.weaponSize === "") continue
			const weapon = COMPONENTS.bestWeapon({ weapons: unlocked, line: row.weaponLine, size: row.weaponSize })
			if (weapon !== undefined) groups.push({ component: weapon.id, count: row.weaponCount })
		}
		if (armament !== undefined && station.platforms > 0) {
			for (const group of armament.weapons) groups.push({ component: group.component, count: group.count * station.platforms })
		}
	}
	return groups
}

function refresh({ state, starbase }: BaseStateParams): void {
	const outpost = STARBASE_RECORDS.outpostAt({ state, system: starbase.system })
	if (outpost !== undefined) outpost.weapons = weapons({ state, starbase })
	STARBASE_EFFECTS.derive({ state, starbase })
}

function grow({ outpost, before, after }: GrowParams): void {
	outpost.hp += Math.max(0, after.hull - before.hull)
	outpost.armor += Math.max(0, after.armor - before.armor)
}

function repair({ state }: RepairParams): void {
	for (const outpost of state.territory.outposts) {
		const max = maxOf({ state, outpost })
		outpost.armor = Math.min(max.armor, outpost.armor + max.armor * COMBAT.REPAIR_PER_MONTH)
		outpost.hp = Math.min(max.hull, outpost.hp + max.hull * COMBAT.REPAIR_PER_MONTH)
	}
}

export const STARBASE_DEFENSE = { maxLayers, maxOf, weapons, refresh, grow, repair }
