import { ACTOR_EMPIRES } from "@/model/starreach/actors/empire"
import { FALLEN_GUARDIANS } from "@/model/starreach/actors/fallen/guardians"
import { ACTOR_FLEETS } from "@/model/starreach/actors/fleet"
import { ACTOR_ROSTER } from "@/model/starreach/actors/roster"
import { ACTOR_SCHEDULE } from "@/model/starreach/actors/schedule" // M52
import type { GameState } from "@/model/starreach/state/types"
import type { EmpireRef, GrowingParams, HoldersParams, StateRef, ZoneRef } from "@/model/starreach/actors/fallen/types"
import { COMMANDS } from "@/model/starreach/commands"
import { GALACTIC_FLAGS } from "@/model/starreach/diplomacy/community/flags"
import { FEDERATIONS } from "@/model/starreach/diplomacy/federations"
import { PERSONALITY } from "@/model/starreach/diplomacy/relations/personality"
import { RELATIONS } from "@/model/starreach/diplomacy/relations"
import { FLEET_POWER } from "@/model/starreach/fleets/power"
import { PROGRESSION } from "@/model/starreach/leaders/progression"
import { GRAPH } from "@/model/shared/graph"
import { STATE } from "@/model/starreach/state"
import { TABLES } from "@/model/starreach/tables"
import { WAR_RECORDS } from "@/model/starreach/war/records"

const C = TABLES.actors().constants[0]
const DAYS_PER_YEAR = PROGRESSION.DAYS_PER_YEAR
const MACHINE_ARCHETYPE = "machine"
const SLEEPERS_HAPPENED = "sleepers_awake_happened" // events/fallen_empire_awakening_events.txt:30-33, set at :111
const GUARDIANS_HAPPENED = "guardians_of_the_galaxy_happened"
const GESTALT_ETHIC = "collective"
const AWAKENED_CIVICS = ["revanchist-fervor", "ancient-caches-of-technology"]
const DORMANT_TYPES = new Map(TABLES.actors().fallenTypes.map((row) => [row.id, row]))
const BORDER_CACHE = new WeakMap<object, { day: number; adjacency: Int32Array; zone: Set<number> }>()

function dormant({ state }: StateRef): number[] {
	return ACTOR_ROSTER.ofKind({ state, kind: "fallen" }).map((record) => record.empire)
}

function zone({ state }: StateRef): Set<number> {
	const cached = BORDER_CACHE.get(state)
	if (cached !== undefined && cached.day === state.day && cached.adjacency === state.galaxy.laneAdjList) return cached.zone
	const { galaxy } = state
	const found = new Set<number>()
	const graph = { adjOffset: galaxy.laneAdjOffset, adjList: galaxy.laneAdjList }
	for (const empire of dormant({ state })) {
		const { dist } = GRAPH.bfs({ graph, sources: [galaxy.homes[empire]!], maxHops: C.borderJumps })
		dist.forEach((jumps, system) => {
			if (jumps >= 0) found.add(system)
		})
	}
	BORDER_CACHE.set(state, { day: state.day, adjacency: galaxy.laneAdjList, zone: found })
	return found
}

function restricted({ state, system }: { state: GameState; system: number }): boolean {
	return zone({ state }).has(system)
}

function pinPops({ state, empire }: EmpireRef): void {
	for (const colony of state.colonies) {
		if (colony.empire !== empire || colony.groups.every((group) => group.count <= 0)) continue // M41 a wiped colony stays dead
		for (const group of colony.groups) if (group.speciesId === empire) group.count = Math.max(group.count, C.capitalPops)
	}
}

function offenders({ state, empire }: EmpireRef): number[] {
	const found = new Set<number>()
	const near = zoneOf({ state, empire })
	state.galaxy.systemOwner.forEach((owner, system) => {
		if (owner >= 0 && owner !== empire && near.has(system) && !ACTOR_ROSTER.isActor({ state, empire: owner })) found.add(owner)
	})
	return [...found].sort((a, b) => a - b)
}

function zoneOf({ state, empire }: ZoneRef): Set<number> {
	const { galaxy } = state
	const { dist } = GRAPH.bfs({ graph: { adjOffset: galaxy.laneAdjOffset, adjList: galaxy.laneAdjList }, sources: [galaxy.homes[empire]!], maxHops: C.borderJumps })
	const found = new Set<number>()
	dist.forEach((jumps, system) => {
		if (jumps >= 0) found.add(system)
	})
	return found
}

function punish({ state, empire }: EmpireRef): void {
	for (const target of offenders({ state, empire })) {
		if (WAR_RECORDS.warsOf({ state, empire }).length > 0) return
		RELATIONS.meet({ state, a: empire, b: target })
		COMMANDS.apply({ state, command: { kind: "declare-war", empire, target, goal: "fe-humiliation" } })
	}
}

function strongest({ state }: StateRef): number {
	let best = 0
	for (let empire = 0; empire < state.galaxy.homes.length; empire++) {
		if (ACTOR_ROSTER.kindOf({ state, empire }) === "regular") best = Math.max(best, FLEET_POWER.ofEmpire({ state, empire }))
	}
	return best
}

function playable({ state }: StateRef): number[] {
	const found: number[] = []
	for (let empire = 0; empire < state.galaxy.homes.length; empire++) {
		if (ACTOR_ROSTER.kindOf({ state, empire }) === "regular" && !state.wars.eliminated.includes(empire)) found.push(empire)
	}
	return found
}

function holdersOfFallenWorlds({ state, original }: HoldersParams): Set<number> {
	const found = new Set<number>()
	for (const colony of state.colonies) {
		const home = state.worlds.bodies.homeEmpire[colony.body]!
		if (home < 0 || colony.empire === home || ACTOR_ROSTER.kindOf({ state, empire: colony.empire }) !== "regular") continue
		if (original === undefined ? ACTOR_ROSTER.kindOf({ state, empire: home }) === "fallen" || ACTOR_ROSTER.kindOf({ state, empire: home }) === "awakened" : home === original) found.add(colony.empire)
	}
	return found
}

function fallenCountFactor({ state }: StateRef): number {
	const count = dormant({ state }).length
	if (count > 3) return C.sleepersManyFactor
	if (count > 2) return C.sleepersThreeFactor
	if (count > 1) return C.sleepersTwoFactor
	return 1
}

function growingTooStrong({ state, powers }: GrowingParams): boolean {
	const worlds = holdersOfFallenWorlds({ state, original: undefined })
	return powers.some(({ empire, power }) => {
		if (power > C.sleepersRivalPower || worlds.has(empire)) return true
		const federation = FEDERATIONS.of({ state, empire })
		return federation !== undefined && federation.members.reduce((sum, member) => sum + FLEET_POWER.ofEmpire({ state, empire: member }), 0) > C.sleepersFederationPower
	})
}

function awakeningChance({ state, empire }: EmpireRef): number {
	if (state.day / DAYS_PER_YEAR < state.actors.endGameStart) return 0
	if (GALACTIC_FLAGS.has({ state, flag: SLEEPERS_HAPPENED }) || GALACTIC_FLAGS.has({ state, flag: GUARDIANS_HAPPENED })) return 0
	if (DORMANT_TYPES.get(ACTOR_ROSTER.recordOf({ state, empire })!.type)!.archetype === MACHINE_ARCHETYPE || WAR_RECORDS.warsOf({ state, empire }).length > 0) return 0
	if (FLEET_POWER.ofEmpire({ state, empire }) <= C.sleepersOwnPower) return 0
	const powers = playable({ state }).map((rival) => ({ empire: rival, power: FLEET_POWER.ofEmpire({ state, empire: rival }) }))
	if (!growingTooStrong({ state, powers })) return 0
	let mean = C.sleepersMeanYears * fallenCountFactor({ state })
	if (powers.some(({ power }) => power > C.sleepersStrongPower)) mean *= C.sleepersStrongFactor
	if (holdersOfFallenWorlds({ state, original: empire }).size > 0) mean *= C.sleepersFallenWorldFactor
	return ACTOR_SCHEDULE.monthlyChance({ meanMonths: mean * ACTOR_SCHEDULE.MONTHS_PER_YEAR }) // M52
}

function awaken({ state, empire }: EmpireRef): void {
	const record = ACTOR_ROSTER.recordOf({ state, empire })!
	record.kind = "awakened"
	if (!state.governments[empire]!.ethics.includes(GESTALT_ETHIC)) state.governments[empire]!.civics = [...AWAKENED_CIVICS] // fallen_empire_awakening_events.txt:287-292, war_in_heaven_events.txt:126-136
	record.awakenedDay = state.day
	record.nextDay = state.day
	PERSONALITY.assign({ state, empire, id: `awakened-${DORMANT_TYPES.get(record.type)!.personality}` })
	ACTOR_EMPIRES.survey({ state, empire, systems: "all" })
	const rng = STATE.rng({ state })
	const target = strongest({ state }) * (C.awakeningMultiplierBase + C.awakeningMultiplierPerDifficulty * C.difficulty)
	const weights = ACTOR_FLEETS.fallenWeights({ type: record.type })
	for (let count = 0; count < C.awakenedFleetMax && FLEET_POWER.ofEmpire({ state, empire }) < target; count++) {
		ACTOR_FLEETS.spawn({ state, empire, system: state.galaxy.homes[empire]!, mix: ACTOR_FLEETS.draw({ rng, weights, budget: C.startingFleetSize * C.randomFleetSizeUnit }) })
	}
}

function decay({ state, empire }: EmpireRef): void {
	const record = ACTOR_ROSTER.recordOf({ state, empire })!
	const years = (state.day - record.awakenedDay) / DAYS_PER_YEAR
	if (years < C.decadenceStart || record.decadence >= C.decadenceMax) return
	if (STATE.rng({ state }).random() < C.decadenceChance) record.decadence = Math.min(C.decadenceMax, record.decadence + C.decadenceIncrease)
}

function month({ state }: StateRef): void {
	const rng = STATE.rng({ state })
	for (const empire of FALLEN_GUARDIANS.due({ state })) awaken({ state, empire })
	for (const record of [...state.actors.records]) {
		if (state.wars.eliminated.includes(record.empire)) continue
		if (record.kind === "fallen") {
			pinPops({ state, empire: record.empire })
			punish({ state, empire: record.empire })
			if (rng.random() < awakeningChance({ state, empire: record.empire })) {
				GALACTIC_FLAGS.set({ state, flag: SLEEPERS_HAPPENED, days: 0 })
				awaken({ state, empire: record.empire })
			}
		}
		if (record.kind === "awakened") {
			pinPops({ state, empire: record.empire })
			decay({ state, empire: record.empire })
		}
	}
}

export const FALLEN = { restricted, awakeningChance, awaken, month }
