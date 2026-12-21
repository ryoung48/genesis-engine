import { DEVASTATION } from "@/model/starreach/armies/devastation"
import { ACTOR_FLEETS } from "@/model/starreach/actors/fleet"
import { CLANS } from "@/model/starreach/actors/marauders/clans"
import { MARAUDER_FLAGS } from "@/model/starreach/actors/marauders/flags"
import type { BombardedParams, DrivenParams, EndParams, HitParams, KillParams, PayParams, PayResource, RaidRef, SpeciesParams, StartParams, StateRef, TargetParams, TargetRef } from "@/model/starreach/actors/marauders/raids/types"
import type { Raid } from "@/model/starreach/actors/types"
import { ACTOR_SCHEDULE } from "@/model/starreach/actors/schedule"
import { COLONY } from "@/model/starreach/colonies"
import { COMBAT } from "@/model/starreach/combat"
import { COMMANDS } from "@/model/starreach/commands"
import { RELATIONS } from "@/model/starreach/diplomacy/relations"
import { FLEET_POWER } from "@/model/starreach/fleets/power"
import { GRAPH } from "@/model/shared/graph"
import { STATE } from "@/model/starreach/state"
import { TABLES } from "@/model/starreach/tables"
import { WAR_RECORDS } from "@/model/starreach/war/records"

const C = TABLES.actors().constants[0]
const MARAUDERS = TABLES.actors().marauders
const RESOURCES: readonly PayResource[] = ["energy", "minerals", "food"]
const GESTALT_ETHIC = "collective"
const MACHINE_AUTHORITY = "machine-mind"
const SERVITOR_CIVIC = "machine-servitor"
const HIVE_AUTHORITY = "hive"
const ROBOT_ARCHETYPES = ["robot", "machine"]
const RAID_DEVASTATION = 15 // events/marauder_events.txt:5342 marauder.103 planet_devastation >= 15
const PULSE_ODDS = [{ v: true, w: C.raidPulseWeight }, { v: false, w: C.raidPulseNoneWeight }]

function tierOf({ state, target }: TargetRef): number {
	const income = state.stockpiles[target]!.net.minerals
	const found = MARAUDERS.tributes.findIndex((row) => income <= row.maxIncome)
	return found < 0 ? MARAUDERS.tributes.length - 1 : found
}

function fleetRowIndex({ state }: StateRef): number {
	const years = ACTOR_SCHEDULE.years({ state })
	const found = MARAUDERS.raidFleets.findIndex((row) => years < row.beforeYear)
	return found < 0 ? MARAUDERS.raidFleets.length - 1 : found
}

function targetSystem({ state, clan, target }: TargetParams): number {
	const { galaxy } = state
	const { dist } = GRAPH.bfs({ graph: { adjOffset: galaxy.laneAdjOffset, adjList: galaxy.laneAdjList }, sources: [galaxy.homes[clan]!], maxHops: Number.MAX_SAFE_INTEGER })
	let best = -1
	for (const colony of state.colonies) {
		if (colony.empire !== target || COLONY.totalPops({ groups: colony.groups }) === 0 || dist[colony.system]! < 0) continue
		if (best < 0 || dist[colony.system]! < dist[best]!) best = colony.system
	}
	return best
}

function underRaid({ state, target }: TargetRef): boolean {
	return state.actors.raids.some((raid) => raid.target === target)
}

function targets({ state }: StateRef): number[] {
	return CLANS.regulars({ state }).filter((empire) => !underRaid({ state, target: empire }) && !MARAUDER_FLAGS.has({ state, holder: empire, kind: "recently-raided" }))
}

function raiders({ state, target }: TargetRef): number[] {
	return CLANS.dormant({ state }).filter((clan) => CLANS.ready({ state, clan }) && RELATIONS.hasContact({ state, a: clan, b: target }))
}

function start({ state, clan, target, hirer }: StartParams): boolean {
	const system = targetSystem({ state, clan, target })
	if (system < 0) return false
	const fleet = ACTOR_FLEETS.spawnCounts({ state, empire: clan, system: state.galaxy.homes[clan]!, counts: MARAUDERS.raidFleets[fleetRowIndex({ state })]!.fleet })
	MARAUDER_FLAGS.raise({ state, holder: target, kind: "recently-raided", days: C.recentlyRaidedDays })
	if (hirer >= 0) MARAUDER_FLAGS.raise({ state, holder: target, kind: "hired-raid-target", days: C.hiredRaidTargetDays })
	COMBAT.setHostile({ state, a: clan, b: target, hostile: true })
	state.actors.raids.push({
		clan,
		target,
		fleet: fleet.id,
		tier: tierOf({ state, target }),
		fleetRow: fleetRowIndex({ state }),
		hirer,
		startDay: state.day,
		withdrawDay: -1,
		system,
		phase: "approach",
		offer: "first",
	})
	if (fleet.system !== system) COMMANDS.apply({ state, command: { kind: "move-fleet", empire: clan, fleet: fleet.id, stops: [system] } })
	return true
}

function pulse({ state }: StateRef): void {
	if (!ACTOR_SCHEDULE.yearly({ state }) || ACTOR_SCHEDULE.years({ state }) < C.raidStartYears) return
	const rng = STATE.rng({ state })
	if (!rng.weightedChoice(PULSE_ODDS)) return
	const options = targets({ state }).filter((target) => raiders({ state, target }).length > 0)
	if (options.length === 0) return
	const target = rng.choice(options)
	start({ state, clan: rng.choice(raiders({ state, target })), target, hirer: -1 })
}

function conclude({ state, raid }: EndParams): void {
	const fleet = ACTOR_FLEETS.find({ state, id: raid.fleet })
	if (fleet !== undefined) ACTOR_FLEETS.disband({ state, fleet })
	CLANS.of({ state, clan: raid.clan }).cooldownUntil = state.day + C.raidCooldownDays
	state.actors.raids = state.actors.raids.filter((entry) => entry !== raid)
	if (WAR_RECORDS.between({ state, a: raid.clan, b: raid.target }).length === 0) COMBAT.setHostile({ state, a: raid.clan, b: raid.target, hostile: false })
}

function cost({ raid }: { raid: Raid }): number {
	const row = MARAUDERS.tributes[raid.tier]!
	return raid.offer === "first" ? row.cost : row.raidedCost
}

function options({ state, raid }: RaidRef): PayResource[] {
	return RESOURCES.filter((resource) => state.stockpiles[raid.target]!.resources[resource] >= cost({ raid }))
}

function pending({ state }: StateRef): Raid[] {
	return state.actors.raids.filter((raid) => raid.offer === "first" || (raid.offer === "second" && raid.phase === "raiding"))
}

function pay({ state, raid, resource }: PayParams): void {
	state.stockpiles[raid.target]!.resources[resource] -= cost({ raid })
	conclude({ state, raid })
}

function refuse({ raid }: Pick<RaidRef, "raid">): void {
	raid.offer = raid.offer === "first" ? "second" : "closed"
}

function robotic({ state, speciesId }: SpeciesParams): boolean {
	return ROBOT_ARCHETYPES.includes(state.species[speciesId]!.archetype)
}

function seize({ state, raid }: RaidRef): void {
	const row = MARAUDERS.tributes[raid.tier]!
	const stock = state.stockpiles[raid.target]!.resources
	stock.energy = Math.max(0, stock.energy - row.hitEnergy)
	stock.minerals = Math.max(0, stock.minerals - row.hitMinerals)
	stock.food = Math.max(0, stock.food - row.hitFood)
}

function kill({ state, colony, count, spared }: KillParams): void {
	let left = count
	for (const group of colony.groups) {
		if (left === 0) break
		if (group.count === 0 || (spared && robotic({ state, speciesId: group.speciesId }))) continue
		const taken = Math.min(group.count, left)
		group.count -= taken
		left -= taken
	}
}

function hit({ state, raid, colony }: HitParams): void {
	const government = state.governments[raid.target]!
	const gestalt = government.ethics.includes(GESTALT_ETHIC)
	if (gestalt && government.civics.includes(SERVITOR_CIVIC)) kill({ state, colony, count: C.raidServitorPopsKilled, spared: true })
	else if (gestalt && (government.authority === MACHINE_AUTHORITY || government.authority === HIVE_AUTHORITY)) seize({ state, raid })
	else if (COLONY.totalPops({ groups: colony.groups }) >= C.raidPopsCeiling || STATE.rng({ state }).random() < 0.5) seize({ state, raid })
	else kill({ state, colony, count: C.raidPopsKilled, spared: false })
	MARAUDER_FLAGS.raise({ state, holder: colony.id, kind: "planet-raided", days: C.raidCooldownDays })
}

function defended({ state, raid }: RaidRef): boolean {
	return state.fleets.fleets.some((fleet) => fleet.empire === raid.target && fleet.role === "military" && fleet.system === raid.system)
}

function driven({ state, raid, fleet }: DrivenParams): boolean {
	return FLEET_POWER.of({ state, fleet }) < C.raidRetreatPowers[raid.fleetRow]!
}

function raidOn({ state, raid }: RaidRef): void {
	const fleet = ACTOR_FLEETS.find({ state, id: raid.fleet })
	if (fleet === undefined || state.day - raid.startDay >= C.raidKillDays || state.wars.eliminated.includes(raid.target)) return conclude({ state, raid })
	if (raid.phase === "withdrawing") {
		if (state.day >= raid.withdrawDay) conclude({ state, raid })
		return
	}
	if (raid.phase === "approach") {
		if (fleet.system === raid.system && fleet.travelLeft === 0) raid.phase = "raiding"
		else if (fleet.travelLeft === 0 && fleet.route.length === 0) COMMANDS.apply({ state, command: { kind: "move-fleet", empire: raid.clan, fleet: fleet.id, stops: [raid.system] } })
		return
	}
	if (defended({ state, raid })) {
		if (driven({ state, raid, fleet })) conclude({ state, raid })
		return
	}
	if (raid.offer === "second") {
		raid.offer = "closed"
		return
	}
	if (state.colonies.every((colony) => colony.system !== raid.system || colony.empire !== raid.target || COLONY.totalPops({ groups: colony.groups }) === 0)) conclude({ state, raid })
}

function bombarded({ state, colony, bomber }: BombardedParams): void {
	const entry = state.colonies[colony]!
	const raid = state.actors.raids.find((candidate) => candidate.clan === bomber && candidate.phase === "raiding" && candidate.target === entry.empire && candidate.system === entry.system)
	if (raid === undefined || raid.offer === "second" || defended({ state, raid })) return
	if (DEVASTATION.of({ state, colony }) < RAID_DEVASTATION || COLONY.totalPops({ groups: entry.groups }) === 0 || MARAUDER_FLAGS.has({ state, holder: colony, kind: "planet-raided" })) return
	hit({ state, raid, colony: entry })
	raid.phase = "withdrawing"
	raid.withdrawDay = state.day + C.raidWithdrawDays
}

function month({ state }: StateRef): void {
	MARAUDER_FLAGS.expire({ state })
	for (const raid of [...state.actors.raids]) raidOn({ state, raid })
}

export const RAIDS = { start, pulse, pending, options, pay, refuse, month, underRaid, targets, bombarded }
