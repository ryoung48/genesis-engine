import { AI_WAR_TARGETS } from "@/model/starreach/ai/war/targets"
import type { EmpireParams, FleetsPowerParams, FleetTargetParams, InvadeParams, LandParams, PowerParams, TargetsParams, WarParams } from "@/model/starreach/ai/war/campaign/types"
import { ARMIES } from "@/model/starreach/armies"
import { ORBIT } from "@/model/starreach/armies/orbit"
import { CLAIMS } from "@/model/starreach/claims"
import type { Colony } from "@/model/starreach/colonies/types"
import { COMMANDS } from "@/model/starreach/commands"
import { FLEETS } from "@/model/starreach/fleets"
import type { Fleet } from "@/model/starreach/fleets/types"
import { TABLES } from "@/model/starreach/tables"
import { WAR_RECORDS } from "@/model/starreach/war/records"

const AI_INVASION_POWER_RATIO = TABLES.war().constants[0].enemyArmyPowerMult

function defenders({ state, colony }: PowerParams): number {
	const holder = ARMIES.holderOf({ state, colony: colony.id })
	return ARMIES.power({ state, armies: ARMIES.at({ state, colony: colony.id }).filter((army) => army.empire === holder) })
}

function carriedPower({ state, fleets }: FleetsPowerParams): number {
	return ARMIES.power({ state, armies: fleets.flatMap((fleet) => ARMIES.carried({ state, fleet: fleet.id })) })
}

function sendFleets({ state, empire, system }: FleetTargetParams): void {
	for (const fleet of FLEETS.ofRole({ state, empire, role: "military" })) {
		if (fleet.system === system || fleet.travelLeft > 0 || fleet.route.length > 0) continue
		COMMANDS.apply({ state, command: { kind: "move-fleet", empire, fleet: fleet.id, stops: [system] } })
	}
}

function targets({ state, empire, enemies }: TargetsParams): Colony[] {
	return state.colonies
		.filter((colony) => {
			if (!enemies.includes(ARMIES.holderOf({ state, colony: colony.id }))) return false
			return ORBIT.controls({ state, empire, system: colony.system }) && !ORBIT.hostileShips({ state, empire, system: colony.system })
		})
		.sort(
			(a, b) =>
				Number(CLAIMS.has({ state, empire, system: b.system })) - Number(CLAIMS.has({ state, empire, system: a.system })) ||
				defenders({ state, colony: a }) - defenders({ state, colony: b }) ||
				a.id - b.id,
		)
}

function invade({ state, empire, target, lead }: InvadeParams): void {
	const command = { kind: "invade", empire, fleet: lead, colony: target.id } as const
	if (ARMIES.validate({ state, command }).accepted) COMMANDS.apply({ state, command })
}

function land({ state, empire, target, idle }: LandParams): void {
	const here = idle.filter((fleet) => fleet.system === target.system)
	for (const fleet of idle) {
		if (fleet.system !== target.system) COMMANDS.apply({ state, command: { kind: "move-fleet", empire, fleet: fleet.id, stops: [target.system] } })
	}
	const [lead, ...rest] = here
	if (lead === undefined) return
	for (const fleet of rest) COMMANDS.apply({ state, command: { kind: "merge-fleet", empire, into: lead.id, from: fleet.id } })
	if (carriedPower({ state, fleets: [lead] }) >= AI_INVASION_POWER_RATIO * defenders({ state, colony: target })) invade({ state, empire, target, lead: lead.id })
}

function idleTransports({ state, empire }: EmpireParams): Fleet[] {
	return FLEETS.ofRole({ state, empire, role: "transport" }).filter(
		(fleet) => fleet.travelLeft === 0 && fleet.route.length === 0 && ARMIES.carried({ state, fleet: fleet.id }).length > 0,
	)
}

function landings({ state, empire, war }: WarParams): void {
	const idle = idleTransports({ state, empire })
	if (idle.length === 0) return
	const [target] = targets({ state, empire, enemies: WAR_RECORDS.opposed({ war, empire }) })
	if (target === undefined) return
	if (carriedPower({ state, fleets: idle }) < AI_INVASION_POWER_RATIO * defenders({ state, colony: target })) return
	land({ state, empire, target, idle })
}

function advance({ state, empire, war }: WarParams): void {
	const system = AI_WAR_TARGETS.objective({ state, empire, war })
	const entry = WAR_RECORDS.participant({ war, empire })!
	entry.staleCount = system === undefined ? entry.staleCount + 1 : 0
	if (system !== undefined) sendFleets({ state, empire, system })
	landings({ state, empire, war })
}

export const AI_WAR_CAMPAIGN = { AI_INVASION_POWER_RATIO, advance }
