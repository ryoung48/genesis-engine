import { RNG } from "@/model/shared/random/rng"
import { CONDITIONS } from "@/model/starreach/conditions"
import { DESIGNER } from "@/model/starreach/designs"
import type { EmpireRef } from "@/model/starreach/designs/components/types"
import { PREFERENCE_POLICY } from "@/model/starreach/designs/preferences/policy"
import { PERSONALITY } from "@/model/starreach/diplomacy/relations/personality"
import { EMPIRE_TYPES } from "@/model/starreach/empire-types"
import { POLICIES } from "@/model/starreach/politics/policies"
import { TABLES } from "@/model/starreach/tables"
import type { StepParams } from "@/model/starreach/tick/registry/types"

const { doctrines, weaponPreferences, defensePreferences } = TABLES.ships()

function rollEmpire({ state, empire }: EmpireRef): void {
	const { weaponPreference, armorRatio, shieldsRatio, id } = PERSONALITY.of({ state, empire })
	const context = {
		...EMPIRE_TYPES.context({ species: state.species[empire]!, government: state.governments[empire]!, origin: state.empireTypes[empire]!.origin }),
		personality: id,
		weaponPreference,
		armorRatio,
		shieldsRatio,
	}
	const rng = RNG.createStringRng({ seed: `${state.seed}:ship-preferences:${empire}` })
	const doctrine = rng.weightedChoice(doctrines.map((row) => ({ v: row.id, w: CONDITIONS.weight({ weight: row.weight, context }) })))!
	const weapon = rng.weightedChoice(weaponPreferences.map((row) => ({ v: row.id, w: CONDITIONS.weight({ weight: row.weight, context }) })))!
	const defense = rng.weightedChoice(defensePreferences.map((row) => ({ v: row, w: CONDITIONS.weight({ weight: row.weight, context }) })))!
	state.designs[empire]!.preferences = { doctrine, weapon, armorRatio: defense.armorRatio, shieldsRatio: defense.shieldsRatio }
	record({ state, empire })
	DESIGNER.refresh({ state, empire })
}

function record({ state, empire }: EmpireRef): void {
	if (state.policies[empire] === undefined) return
	const shown = new Set(POLICIES.groups({ state, empire }).map((group) => group.id))
	for (const choice of PREFERENCE_POLICY.choices({ preferences: state.designs[empire]!.preferences })) {
		if (shown.has(choice.group)) POLICIES.start({ state, empire, ...choice })
	}
}

function sync({ state, empire }: EmpireRef): void {
	const preferences = PREFERENCE_POLICY.preferencesOf({ held: state.policies[empire]!.held })
	if (preferences === undefined) return
	state.designs[empire]!.preferences = preferences
	DESIGNER.refresh({ state, empire })
}

function roll({ state }: StepParams): void {
	for (let empire = 0; empire < state.species.length; empire++) rollEmpire({ state, empire })
}

export const SHIP_PREFERENCES = { roll, rollEmpire, sync }
