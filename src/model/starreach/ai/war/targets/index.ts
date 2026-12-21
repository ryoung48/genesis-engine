import { ACTOR_ROSTER } from "@/model/starreach/actors/roster"
import { AI_CLAIMS } from "@/model/starreach/ai/claims"
import { AI_WAR_NOMADS } from "@/model/starreach/ai/war/nomads"
import type { Candidate, EmpireParams, NearestParams, PairParams, PowerSumParams, ScoreParams, WarParams } from "@/model/starreach/ai/war/targets/types"
import { ARMIES } from "@/model/starreach/armies"
import { CLAIMS } from "@/model/starreach/claims"
import { RELATIONS } from "@/model/starreach/diplomacy/relations"
import { FLEETS } from "@/model/starreach/fleets"
import { FLEET_POWER } from "@/model/starreach/fleets/power"
import { OCCUPATION } from "@/model/starreach/territory/occupation"
import { CASUS_BELLI } from "@/model/starreach/war/casus-belli"
import { TABLES } from "@/model/starreach/tables"
import { WAR_RECORDS } from "@/model/starreach/war/records"

const CONSTANTS = TABLES.war().constants[0]
const AI_WAR_POWER_RATIO = 1.5
const BORDER_DISTANCE = 1
const WAR_ATTACK_MILITARY_FLEET_PRIO = 5
const WAR_ATTACK_STARBASE_PRIO = 4
const WAR_ATTACK_PLANET_CONTROLLED_SYSTEM_PRIO = 3
const WAR_ATTACK_PLANET_PRIO = 2
const WAR_ATTACK_CLAIM_PRIO = 1.5
const WAR_DEFENSE_OWN_PLANET_ENEMY_CONTROL_PRIO = 5
const WAR_DEFENSE_OWN_PRIO = 3
const WAR_NO_BORDER_PRIO = 0.01

function eligible({ state, empire, other }: PairParams): boolean {
	const reason = CASUS_BELLI.validate({ state, attacker: empire, defender: other, goal: "conquest" })
	return reason === null || reason === "no-casus-belli"
}

function bordering({ state, empire }: EmpireParams): number[] {
	const found: number[] = []
	for (let other = 0; other < state.galaxy.homes.length; other++) {
		if (other === empire || ACTOR_ROSTER.isActor({ state, empire: other }) || RELATIONS.borderDistance({ state, a: empire, b: other }) !== BORDER_DISTANCE) continue
		if (RELATIONS.hasContact({ state, a: empire, b: other }) && eligible({ state, empire, other })) found.push(other)
	}
	return found
}

function weakest({ state, empire }: EmpireParams): number | undefined {
	return bordering({ state, empire })
		.map((other) => ({ other, claimed: AI_CLAIMS.held({ state, empire, target: other }) > 0, power: FLEET_POWER.ofEmpire({ state, empire: other }) }))
		.sort((a, b) => Number(b.claimed) - Number(a.claimed) || a.power - b.power || a.other - b.other)[0]?.other
}

function ready({ state, empire, other }: PairParams): boolean {
	const ours = FLEET_POWER.ofEmpire({ state, empire })
	const ratio = CASUS_BELLI.totalWarGoal({ state, empire }) === undefined ? AI_WAR_POWER_RATIO : 1
	return ours > 0 && ours >= ratio * FLEET_POWER.ofEmpire({ state, empire: other })
}

function attackScore({ state, empire, system, enemies, fleetSystems }: ScoreParams): number {
	const colonies = state.colonies.filter((colony) => colony.system === system && enemies.includes(ARMIES.holderOf({ state, colony: colony.id })))
	if (OCCUPATION.holds({ state, empire, system })) return colonies.length > 0 ? WAR_ATTACK_PLANET_CONTROLLED_SYSTEM_PRIO : 0
	let score = WAR_NO_BORDER_PRIO
	if (fleetSystems.has(system)) score += WAR_ATTACK_MILITARY_FLEET_PRIO
	if (state.starbases.bases.some((base) => base.system === system && base.level > 0)) score += WAR_ATTACK_STARBASE_PRIO
	if (colonies.length > 0) score += WAR_ATTACK_PLANET_PRIO
	if (CLAIMS.has({ state, empire, system })) score += WAR_ATTACK_CLAIM_PRIO
	return score
}

function sidePower({ state, empires }: PowerSumParams): number {
	return empires.reduce((sum, member) => sum + FLEET_POWER.ofEmpire({ state, empire: member }), 0)
}

function offensive({ state, empire, war }: WarParams): boolean {
	const side = WAR_RECORDS.sideOf({ war, empire })!
	if (side !== "attackers") return true
	return sidePower({ state, empires: WAR_RECORDS.members({ war, side }) }) >= CONSTANTS.enemyFleetPowerMult * sidePower({ state, empires: WAR_RECORDS.opposed({ war, empire }) })
}

function candidates({ state, empire, war }: WarParams): Candidate[] {
	const enemies = WAR_RECORDS.opposed({ war, empire })
	const attacking = offensive({ state, empire, war })
	const fleetSystems = new Set(
		state.fleets.fleets.filter((fleet) => fleet.role === "military" && fleet.travelLeft === 0 && enemies.includes(fleet.empire)).map((fleet) => fleet.system),
	)
	const found = new Map<number, number>()
	state.galaxy.systemOwner.forEach((owner, system) => {
		if (!attacking || !enemies.includes(owner)) return
		const score = attackScore({ state, empire, war, system, enemies, fleetSystems })
		if (score > 0) found.set(system, score)
	})
	if (attacking) for (const [system, score] of AI_WAR_NOMADS.objectives({ state, enemies })) found.set(system, (found.get(system) ?? 0) + score) // M38g arkships and waystations of a nomad enemy
	for (const entry of state.territory.occupied) {
		if (entry.owner === empire && enemies.includes(entry.occupier)) found.set(entry.system, WAR_DEFENSE_OWN_PRIO)
	}
	for (const colony of state.colonies) {
		if (colony.empire === empire && enemies.includes(colony.occupier)) found.set(colony.system, WAR_DEFENSE_OWN_PLANET_ENEMY_CONTROL_PRIO)
	}
	return [...found].map(([system, score]) => ({ system, score }))
}

function nearest({ state, empire, candidates: tied }: NearestParams): number {
	const anchor = FLEETS.ofRole({ state, empire, role: "military" }).find((fleet) => fleet.travelLeft === 0 && fleet.route.length === 0)
	if (anchor === undefined) return tied[0]!.system
	let best = tied[0]!.system
	let bestDays = Number.POSITIVE_INFINITY
	for (const entry of tied) {
		const days = FLEETS.etaDays({ state, fleet: anchor, to: entry.system })
		if (days >= 0 && days < bestDays) {
			best = entry.system
			bestDays = days
		}
	}
	return best
}

function objective({ state, empire, war }: WarParams): number | undefined {
	const found = candidates({ state, empire, war })
	if (found.length === 0) return undefined
	const top = Math.max(...found.map((entry) => entry.score))
	return nearest({ state, empire, candidates: found.filter((entry) => entry.score === top).sort((a, b) => a.system - b.system) })
}

export const AI_WAR_TARGETS = { AI_WAR_POWER_RATIO, weakest, ready, objective }
