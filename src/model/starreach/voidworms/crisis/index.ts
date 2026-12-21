import { GRAPH } from "@/model/shared/graph"
import { ACTOR_HOSTILITY } from "@/model/starreach/actors/hostility"
import { ACTOR_ROSTER } from "@/model/starreach/actors/roster"
import { ACTOR_SCHEDULE } from "@/model/starreach/actors/schedule"
import { COLONY } from "@/model/starreach/colonies"
import { COMBAT } from "@/model/starreach/combat"
import { COMMANDS } from "@/model/starreach/commands"
import { FLEETS } from "@/model/starreach/fleets"
import type { Fleet } from "@/model/starreach/fleets/types"
import type { ModifierQuery, ModifierSet } from "@/model/starreach/modifiers/types"
import { STATE } from "@/model/starreach/state"
import { TABLES } from "@/model/starreach/tables"
import type { StateRef, SystemRef, TargetParams } from "@/model/starreach/voidworms/crisis/types"
import { VOIDWORM_FLEETS } from "@/model/starreach/voidworms/fleets"
import { VOIDWORM_ACTOR } from "@/model/starreach/voidworms/actor"
import { VOIDWORM_PLAGUE } from "@/model/starreach/voidworms/plague"

const C = TABLES.voidworms().constants[0]
const COUNTRY_SITUATION = "voidworm-country-situation"
const ROLL_RANGE = 100 // events/grand_archive_events.txt 756-760: the yearly start roll is drawn from 0 to 100
const CRISIS_MODIFIERS: ModifierSet = { "ship-fire-rate": C.crisisCombatMult, "ship-armor": C.crisisCombatMult, "ship-hull": C.crisisCombatMult } // static_modifiers/21_static_modifiers_grand_archive.txt 43-47

function nestSpawnMinimum(): number {
	return Math.round(C.nestSpawnMinimum * C.scaling)
}

function respawnMonths({ state }: StateRef): number {
	return Math.ceil((C.respawnMonthsNumerator / Math.max(1, state.voidworms.systems.length)) * C.monthsPerYear)
}

function startChance({ state }: StateRef): number {
	const surplus = Math.max(0, VOIDWORM_FLEETS.units({ state }) - nestSpawnMinimum()) * C.surplusMult
	return Math.min(C.crisisStartChanceCap, C.scaling + surplus)
}

function recordOf({ state }: StateRef) {
	return ACTOR_ROSTER.recordOf({ state, empire: state.voidworms.empire })!
}

function modifierSource({ state, scope }: ModifierQuery): ModifierSet {
	if (scope.kind !== "empire" || !VOIDWORM_ACTOR.crisis({ state, empire: scope.empire })) return {}
	return CRISIS_MODIFIERS
}

function nestSystems({ state }: StateRef): number[] {
	return state.voidworms.systems.filter((system) => VOIDWORM_FLEETS.nestsAt({ state, system }) > 0)
}

function pulseRespawn({ state }: StateRef): void {
	if (state.voidworms.elapsedMonths % respawnMonths({ state }) !== 0 || VOIDWORM_FLEETS.units({ state }) >= nestSpawnMinimum()) return
	for (const system of nestSystems({ state })) VOIDWORM_FLEETS.spawn({ state, system, stage: VOIDWORM_FLEETS.SMALL_STAGE, count: C.monthlyRespawnNymphs, age: 0 })
}

function launch({ state }: StateRef): void {
	const { voidworms } = state
	voidworms.phase = "crisis"
	voidworms.stats.crisisStartDay = state.day
	voidworms.nextCrisisRespawn = state.day + C.crisisRespawnDays
	recordOf({ state }).kind = "crisis"
	VOIDWORM_FLEETS.refresh({ state })
	for (const system of nestSystems({ state })) VOIDWORM_FLEETS.spawn({ state, system, stage: VOIDWORM_FLEETS.TITAN_STAGE, count: C.crisisStartTitans, age: VOIDWORM_FLEETS.ageOf({ stage: VOIDWORM_FLEETS.TITAN_STAGE }) })
	ACTOR_HOSTILITY.sync({ state })
	VOIDWORM_PLAGUE.start({ state })
}

function yearlyRoll({ state }: StateRef): void {
	if (state.voidworms.elapsedMonths % C.monthsPerYear !== 0 || VOIDWORM_FLEETS.nests({ state }) === 0) return
	if (ACTOR_SCHEDULE.midYears({ state }) < C.crisisMinYear || ACTOR_SCHEDULE.endYears({ state }) >= 0) return
	if (STATE.rng({ state }).random() * ROLL_RANGE < startChance({ state })) launch({ state })
}

function crisisRespawn({ state }: StateRef): void {
	if (state.day < state.voidworms.nextCrisisRespawn) return
	state.voidworms.nextCrisisRespawn = state.day + C.crisisRespawnDays
	if (VOIDWORM_FLEETS.units({ state }) >= VOIDWORM_FLEETS.crisisMaximumPopulation({ state })) return
	for (const system of nestSystems({ state })) {
		if (VOIDWORM_FLEETS.unitsAt({ state, system }) >= C.crisisRespawnHomeMax) continue
		VOIDWORM_FLEETS.spawn({ state, system, stage: VOIDWORM_FLEETS.SMALL_STAGE, count: C.crisisRespawnSmall, age: 0 })
		VOIDWORM_FLEETS.spawn({ state, system, stage: 1, count: C.crisisRespawnMedium, age: VOIDWORM_FLEETS.STAGES[1]!.ageMin })
		VOIDWORM_FLEETS.spawn({ state, system, stage: VOIDWORM_FLEETS.LARGE_STAGE, count: C.crisisRespawnLarge, age: VOIDWORM_FLEETS.STAGES[VOIDWORM_FLEETS.LARGE_STAGE]!.ageMin })
		VOIDWORM_FLEETS.spawn({ state, system, stage: VOIDWORM_FLEETS.TITAN_STAGE, count: C.crisisRespawnTitans, age: VOIDWORM_FLEETS.ageOf({ stage: VOIDWORM_FLEETS.TITAN_STAGE }) })
	}
}

function idle({ fleet }: { fleet: Fleet }): boolean {
	return fleet.travelLeft === 0 && fleet.route.length === 0 && fleet.jump.windup === 0
}

function assemble({ state }: StateRef): void {
	const titans = new Set(state.voidworms.ships.filter((entry) => entry.stage === VOIDWORM_FLEETS.TITAN_STAGE).map((entry) => entry.ship))
	for (const fleet of [...state.fleets.fleets]) {
		if (fleet.empire !== state.voidworms.empire || !idle({ fleet })) continue
		const mine = fleet.ships.filter((ship) => titans.has(ship.id))
		if (mine.length === 0 || (mine.length === fleet.ships.length && mine.length <= C.crisisAggressiveMaxShips)) continue
		const rest = fleet.ships.filter((ship) => !titans.has(ship.id))
		fleet.ships = rest
		for (let index = 0; index < mine.length; index += C.crisisAggressiveMaxShips) {
			FLEETS.spawn({ state, empire: fleet.empire, system: fleet.system, role: "military", ships: mine.slice(index, index + C.crisisAggressiveMaxShips) })
		}
		if (rest.length === 0) FLEETS.remove({ state, fleet })
	}
}

function target({ state, from }: TargetParams): number {
	const { galaxy } = state
	const { dist } = GRAPH.bfs({ graph: { adjOffset: galaxy.laneAdjOffset, adjList: galaxy.laneAdjList }, sources: [from], maxHops: Number.MAX_SAFE_INTEGER })
	let best = -1
	for (const colony of state.colonies) {
		if (VOIDWORM_ACTOR.immune({ state, empire: colony.empire }) || ACTOR_ROSTER.kindOf({ state, empire: colony.empire }) !== "regular" || COLONY.totalPops({ groups: colony.groups }) <= 0) continue
		const away = dist[colony.system]!
		if (away <= 0 || (best >= 0 && away >= dist[best]!)) continue
		best = colony.system
	}
	return best
}

function colonyHere({ state, system }: SystemRef): boolean {
	return state.colonies.some((colony) => colony.system === system && !VOIDWORM_ACTOR.immune({ state, empire: colony.empire }) && ACTOR_ROSTER.kindOf({ state, empire: colony.empire }) === "regular" && COLONY.totalPops({ groups: colony.groups }) > 0)
}

function aggress({ state }: StateRef): void {
	const aggressors = new Set(VOIDWORM_FLEETS.titanFleets({ state }))
	for (const fleet of aggressors) {
		if (!idle({ fleet }) || colonyHere({ state, system: fleet.system })) continue
		const goal = target({ state, from: fleet.system })
		if (goal >= 0) COMMANDS.apply({ state, command: { kind: "move-fleet", empire: fleet.empire, fleet: fleet.id, stops: [goal] } })
	}
}

function end({ state }: StateRef): void {
	const { voidworms } = state
	voidworms.phase = "ended"
	voidworms.stats.crisisEndDay = state.day
	recordOf({ state }).kind = "fauna"
	for (let other = 0; other < state.galaxy.homes.length; other++) {
		if (other !== voidworms.empire) COMBAT.setHostile({ state, a: voidworms.empire, b: other, hostile: false })
	}
	VOIDWORM_FLEETS.refresh({ state })
	VOIDWORM_FLEETS.cull({ state, limit: VOIDWORM_FLEETS.maximumPopulation({ state }) })
	VOIDWORM_PLAGUE.destroyAll({ state })
	const country = state.situations.active.find((entry) => entry.type === COUNTRY_SITUATION)
	if (country !== undefined) country.ending = "destroy"
}

function month({ state }: StateRef): void {
	const { voidworms } = state
	if (voidworms.phase === "ended") return
	if (voidworms.phase === "dormant") {
		pulseRespawn({ state })
		yearlyRoll({ state })
		return
	}
	crisisRespawn({ state })
	assemble({ state })
	aggress({ state })
	VOIDWORM_PLAGUE.completed({ state })
	if (VOIDWORM_FLEETS.nests({ state }) === 0) VOIDWORM_PLAGUE.finishAll({ state })
	if (VOIDWORM_PLAGUE.everyoneImmune({ state }) || (VOIDWORM_FLEETS.nests({ state }) === 0 && VOIDWORM_FLEETS.ships({ state }) === 0)) end({ state })
}

export const VOIDWORM_CRISIS = { startChance, modifierSource, month, launch, end, nestSpawnMinimum }
