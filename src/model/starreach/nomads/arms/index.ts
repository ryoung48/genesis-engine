import { COMPONENTS } from "@/model/starreach/designs/components"
import type { Layers } from "@/model/starreach/designs/layers/types"
import type { WeaponGroup } from "@/model/starreach/designs/stats/types"
import type { ArkshipStateRef, ComponentParams, MendParams, StrikeParams } from "@/model/starreach/nomads/arms/types"
import { NOMAD_LEVELS } from "@/model/starreach/nomads/levels"
import { TABLES } from "@/model/starreach/tables"

const REENABLE_HULL = 1000 // events/nomads_arkship_events.txt arkship.1022 repair_amount = 1000 on the yearly pulse (on_actions/00_on_actions.txt:424-458)
const EVASION_SCALE = 100 // deviation: 29_nomads_dlc_ships.txt gives evasion 5 on the 0-100 scale; combat takes a 0-1 chance offset
const COMPONENT_BUILDINGS = new Map(TABLES.nomads().arkshipComponents.map((row) => [row.id, row]))
const MODULES = new Map(TABLES.nomads().arkshipModules.map((row) => [row.id, row]))

function componentValue({ state, arkship, kind }: ComponentParams): number {
	const usable = COMPONENTS.available({ state, empire: arkship.empire }).utilities.filter((row) => row.kind === kind && row.slot === "large")
	return usable.reduce((best, row) => Math.max(best, row.value), 0)
}

function maxLayers({ state, arkship }: ArkshipStateRef): Layers {
	const level = NOMAD_LEVELS.of({ level: arkship.level })
	const layers = { shield: level.shield, armor: level.armor, hull: level.hp }
	for (const id of arkship.buildings) {
		const row = COMPONENT_BUILDINGS.get(id)
		if (row !== undefined) layers[row.kind] += row.components * componentValue({ state, arkship, kind: row.kind }) // 00_arkship_component_buildings.txt equipped_component x3 LARGE_ARMOR / LARGE_SHIELD, best tier the empire has
	}
	return layers
}

function weapons({ state, arkship }: ArkshipStateRef): WeaponGroup[] {
	const groups: WeaponGroup[] = []
	const unlocked = COMPONENTS.available({ state, empire: arkship.empire }).weapons
	for (const id of arkship.modules) {
		const row = MODULES.get(id)
		if (row === undefined || row.weaponLine === "" || row.weaponSize === "") continue
		const weapon = COMPONENTS.bestWeapon({ weapons: unlocked, line: row.weaponLine, size: row.weaponSize })
		if (weapon !== undefined) groups.push({ component: weapon.id, count: row.weaponCount })
	}
	return groups
}

function evasionOf({ arkship }: Pick<ArkshipStateRef, "arkship">): number {
	return NOMAD_LEVELS.of({ level: arkship.level }).evasion / EVASION_SCALE
}

function disable({ arkship }: Pick<ArkshipStateRef, "arkship">): void {
	arkship.disabled = true
	arkship.layers.hull = Math.max(0, arkship.layers.hull)
}

function refresh({ state, arkship }: ArkshipStateRef): void {
	arkship.weapons = weapons({ state, arkship })
}

function fresh({ state, arkship }: ArkshipStateRef): void {
	arkship.layers = maxLayers({ state, arkship })
	refresh({ state, arkship })
}

function mend({ state, arkship, fraction }: MendParams): void {
	if (arkship.disabled) return
	const max = maxLayers({ state, arkship })
	arkship.layers.shield = max.shield
	arkship.layers.armor = Math.min(max.armor, arkship.layers.armor + max.armor * fraction)
	arkship.layers.hull = Math.min(max.hull, arkship.layers.hull + max.hull * fraction)
}

function reenable({ state, arkship }: ArkshipStateRef): void {
	if (!arkship.disabled) return
	arkship.layers.hull = Math.min(maxLayers({ state, arkship }).hull, arkship.layers.hull + REENABLE_HULL)
	arkship.disabled = false
}

function strike({ arkship, amount }: StrikeParams): void {
	let left = amount
	for (const layer of ["shield", "armor", "hull"] as const) {
		const taken = Math.min(arkship.layers[layer], left)
		arkship.layers[layer] -= taken
		left -= taken
	}
	if (arkship.layers.hull <= 0) disable({ arkship })
}

export const NOMAD_ARMS = { strike, evasionOf, disable, maxLayers, weapons, refresh, fresh, mend, reenable }
