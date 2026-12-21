import { CRISIS } from "@/model/starreach/actors/crisis"
import { ACTOR_FLEETS } from "@/model/starreach/actors/fleet"
import { KHAN } from "@/model/starreach/actors/marauders/khan"
import { RAIDS } from "@/model/starreach/actors/marauders/raids"
import { ACTOR_ROSTER } from "@/model/starreach/actors/roster"
import { AI_WAR_CAMPAIGN } from "@/model/starreach/ai/war/campaign"
import type { DeclareParams, EmpireRef, RaidRef } from "@/model/starreach/ai/crisis/types"
import { COMMANDS } from "@/model/starreach/commands"
import { RELATIONS } from "@/model/starreach/diplomacy/relations"
import { SUBJECT_RECORDS } from "@/model/starreach/diplomacy/subjects/records"
import { FLEET_POWER } from "@/model/starreach/fleets/power"
import { STATE } from "@/model/starreach/state"
import type { StepParams } from "@/model/starreach/tick/registry/types"
import { WAR_RECORDS } from "@/model/starreach/war/records"

function threats({ state }: Pick<EmpireRef, "state">): number[] {
	const found = CRISIS.records({ state }).map((record) => record.empire)
	const horde = KHAN.record({ state })
	return horde === undefined ? found : [...found, horde.empire]
}

function fight({ state, empire }: EmpireRef): void {
	for (const war of WAR_RECORDS.warsOf({ state, empire })) AI_WAR_CAMPAIGN.advance({ state, empire, war })
}

function declareOn({ state, empire, threat, goal }: DeclareParams): void {
	if (WAR_RECORDS.between({ state, a: empire, b: threat }).length > 0 || SUBJECT_RECORDS.overlordOf({ state, subject: empire }) === threat) return
	RELATIONS.meet({ state, a: empire, b: threat })
	COMMANDS.apply({ state, command: { kind: "declare-war", empire, target: threat, goal } })
}

function respond({ state, empire }: EmpireRef): void {
	for (const threat of threats({ state })) declareOn({ state, empire, threat, goal: "end-threat-ae" })
}

function crisisFighter({ state, empire }: EmpireRef): void {
	for (const threat of threats({ state })) declareOn({ state, empire, threat, goal: "ae-total-war" })
}

function pay({ state, raid }: RaidRef): void {
	const choice = STATE.rng({ state }).choice([...RAIDS.options({ state, raid }), "refuse" as const])
	if (choice === "refuse") RAIDS.refuse({ raid })
	else RAIDS.pay({ state, raid, resource: choice })
}

function tribute({ state, empire }: EmpireRef): void {
	for (const raid of RAIDS.pending({ state }).filter((entry) => entry.target === empire)) pay({ state, raid })
}

function defend({ state, empire }: EmpireRef): void {
	if (WAR_RECORDS.warsOf({ state, empire }).length > 0) return
	for (const raid of state.actors.raids.filter((entry) => entry.target === empire)) {
		const raider = ACTOR_FLEETS.find({ state, id: raid.fleet })
		const idle = ACTOR_FLEETS.ofEmpire({ state, empire }).filter((fleet) => fleet.travelLeft === 0 && fleet.route.length === 0 && fleet.system !== raid.system)
		if (raider === undefined || FLEET_POWER.ofShips({ state, empire, ships: idle.flatMap((fleet) => fleet.ships) }) < FLEET_POWER.of({ state, fleet: raider })) continue
		for (const fleet of idle) COMMANDS.apply({ state, command: { kind: "move-fleet", empire, fleet: fleet.id, stops: [raid.system] } })
	}
}

function step({ state }: StepParams): void {
	for (let empire = 0; empire < state.galaxy.homes.length; empire++) {
		if (state.wars.eliminated.includes(empire)) continue
		const kind = ACTOR_ROSTER.kindOf({ state, empire })
		if (kind === "regular") {
			respond({ state, empire })
			tribute({ state, empire })
			defend({ state, empire })
		}
		if (kind === "awakened") crisisFighter({ state, empire })
		if (kind === "fallen") fight({ state, empire })
	}
}

export const AI_CRISIS = { step }
