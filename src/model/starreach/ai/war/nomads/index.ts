import { ACTOR_ROSTER } from "@/model/starreach/actors/roster"
import type { EmpireParams, NomadPick, ObjectivesParams } from "@/model/starreach/ai/war/nomads/types"
import { CONDITIONS } from "@/model/starreach/conditions"
import { FLEET_POWER } from "@/model/starreach/fleets/power"
import { OFFERS } from "@/model/starreach/research/offers"
import type { WarGoalKind } from "@/model/starreach/tables/types"
import { CASUS_BELLI } from "@/model/starreach/war/casus-belli"
import { WAR_GOALS } from "@/model/starreach/war/goals"

const ARKSHIP_PRIO = 5 // the military-fleet priority of targets.ts, an armed arkship is a fleet
const WAYSTATION_PRIO = 4 // the starbase priority of targets.ts, a waystation is a starbase

function goalOf({ state, empire }: EmpireParams): WarGoalKind {
	return state.governments[empire]?.nomadic === true ? "nomad-raid" : "expel-nomads"
}

function pick({ state, empire }: EmpireParams): NomadPick | undefined {
	const goal = goalOf({ state, empire })
	if (CONDITIONS.weight({ weight: WAR_GOALS.row({ goal }).weight, context: OFFERS.context({ state, empire }) }) <= 0) return undefined // wg_nomad_raid and wg_expel_nomads ai_weight 10 (07_nomad_war_goals.txt:83, :393)
	const open: number[] = []
	for (let other = 0; other < state.galaxy.homes.length; other++) {
		if (other === empire || !ACTOR_ROSTER.runsAi({ state, empire: other })) continue
		if (CASUS_BELLI.validate({ state, attacker: empire, defender: other, goal }) === null) open.push(other)
	}
	const [target] = open.map((other) => ({ other, power: FLEET_POWER.ofEmpire({ state, empire: other }) })).sort((a, b) => a.power - b.power || a.other - b.other)
	return target === undefined ? undefined : { target: target.other, goal }
}

function objectives({ state, enemies }: ObjectivesParams): Map<number, number> {
	const found = new Map<number, number>()
	for (const arkship of state.actors.nomads.arkships) if (!arkship.disabled && enemies.includes(arkship.empire)) found.set(arkship.system, (found.get(arkship.system) ?? 0) + ARKSHIP_PRIO)
	for (const station of state.actors.nomads.waystations) if (!station.disabled && enemies.includes(station.empire)) found.set(station.system, (found.get(station.system) ?? 0) + WAYSTATION_PRIO)
	return found
}

export const AI_WAR_NOMADS = { pick, objectives }
