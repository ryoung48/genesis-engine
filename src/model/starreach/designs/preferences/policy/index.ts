import type { HeldRef, PolicyChoice, PreferencesRef } from "@/model/starreach/designs/preferences/policy/types"
import type { ShipPreferences } from "@/model/starreach/designs/preferences/types"
import { TABLES } from "@/model/starreach/tables"

const { doctrines, weaponPreferences, defensePreferences } = TABLES.ships()
const DOCTRINE_GROUP = "fleet-doctrine"
const WEAPON_GROUP = "weapon-preference"
const DEFENSE_GROUP = "defense-preference"
const DOCTRINE_SUFFIX = "-fleet-doctrine"
const WEAPON_PREFIX = "weapon-preference-"
const GROUPS: ReadonlySet<string> = new Set([DOCTRINE_GROUP, WEAPON_GROUP, DEFENSE_GROUP])

function choices({ preferences }: PreferencesRef): PolicyChoice[] {
	const defense = defensePreferences.find((row) => row.armorRatio === preferences.armorRatio && row.shieldsRatio === preferences.shieldsRatio)
	if (defense === undefined) return []
	return [
		{ group: DOCTRINE_GROUP, option: `${preferences.doctrine}${DOCTRINE_SUFFIX}` },
		{ group: WEAPON_GROUP, option: `${WEAPON_PREFIX}${preferences.weapon}` },
		{ group: DEFENSE_GROUP, option: defense.id },
	]
}

function preferencesOf({ held }: HeldRef): ShipPreferences | undefined {
	const doctrine = doctrines.find((row) => `${row.id}${DOCTRINE_SUFFIX}` === held[DOCTRINE_GROUP])
	const weapon = weaponPreferences.find((row) => `${WEAPON_PREFIX}${row.id}` === held[WEAPON_GROUP])
	const defense = defensePreferences.find((row) => row.id === held[DEFENSE_GROUP])
	if (doctrine === undefined || weapon === undefined || defense === undefined) return undefined
	return { doctrine: doctrine.id, weapon: weapon.id, armorRatio: defense.armorRatio, shieldsRatio: defense.shieldsRatio }
}

export const PREFERENCE_POLICY = { GROUPS, choices, preferencesOf }
