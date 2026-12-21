import { ACTOR_FLEETS } from "@/model/starreach/actors/fleet"
import { FAUNA_SALVAGE } from "@/model/starreach/actors/fauna/salvage"
import { FLEETS } from "@/model/starreach/fleets"
import { SHIPS } from "@/model/starreach/fleets/ships"
import type { Fleet } from "@/model/starreach/fleets/types"
import { MODIFIERS } from "@/model/starreach/modifiers"
import { STATE } from "@/model/starreach/state"
import { TABLES } from "@/model/starreach/tables"
import type { AgeParams, CullParams, DesignParams, FleetRef, KilledShip, RateParams, ReformParams, RegisterParams, RemoveParams, SpawnNestParams, SpawnParams, StageRef, StateRef, SystemRef } from "@/model/starreach/voidworms/fleets/types"

const TABLE = TABLES.voidworms()
const C = TABLE.constants[0]
const STAGES = TABLE.stages
const NEST = TABLE.nest[0]
const CLASSES = new Map(TABLES.fauna().shipClasses.map((row) => [row.id, row]))
const COUNTRY = "voidworms"
const NEST_STAGE = -1
const TITAN_STAGE = STAGES.length - 1
const DAYS_PER_MONTH = C.daysPerYear / C.monthsPerYear
const TITAN_CULL_WEIGHT = 100 // scripted_effects/grand_archive_effects.txt 281-300 end_voidworms_crisis: titans weight 100
const BIG_SMALL_CULL_WEIGHT = 2 // same weights block: large and small ships weight 2
const SMALL_STAGE = 0
const LARGE_STAGE = 2

function stageOf({ age }: AgeParams): number {
	const found = STAGES.findIndex((stage) => age >= stage.ageMin && (stage.ageMax === 0 || age < stage.ageMax))
	return found < 0 ? TITAN_STAGE : found
}

function ageOf({ stage }: StageRef): number {
	return STAGES[stage]!.ageMin
}

function designOf({ state, stage }: DesignParams): number {
	return ACTOR_FLEETS.designOf({ state, empire: state.voidworms.empire, ship: STAGES[stage]!.id })
}

function register({ state, fleet, stage, age }: RegisterParams): void {
	for (const ship of fleet.ships) state.voidworms.ships.push({ ship: ship.id, stage, age, system: fleet.system, breedAfter: state.day })
}

function recordFleet({ state, fleet }: FleetRef): void {
	state.actors.fauna.fleets.push({ fleet: fleet.id, home: fleet.system, system: fleet.system, country: COUNTRY, wanders: false, salvage: FAUNA_SALVAGE.alive({ state, fleet }) })
}

function spawn({ state, system, stage, count, age }: SpawnParams): Fleet {
	const fleet = ACTOR_FLEETS.spawn({ state, empire: state.voidworms.empire, system, mix: [{ ship: STAGES[stage]!.id, count }] })
	register({ state, fleet, stage, age })
	recordFleet({ state, fleet })
	return fleet
}

function spawnNest({ state, system }: SpawnNestParams): Fleet {
	const fleet = ACTOR_FLEETS.spawn({ state, empire: state.voidworms.empire, system, mix: [{ ship: NEST.id, count: 1 }] })
	register({ state, fleet, stage: NEST_STAGE, age: 0 })
	return fleet
}

function nests({ state }: StateRef): number {
	return state.voidworms.ships.filter((entry) => entry.stage === NEST_STAGE).length
}

function nestsAt({ state, system }: SystemRef): number {
	return state.voidworms.ships.filter((entry) => entry.stage === NEST_STAGE && entry.system === system).length
}

function unitsAt({ state, system }: SystemRef): number {
	return state.voidworms.ships.filter((entry) => entry.stage !== NEST_STAGE && entry.system === system).reduce((sum, entry) => sum + (entry.stage === TITAN_STAGE ? C.titanShipUnits : 1), 0)
}

function units({ state }: StateRef): number {
	return state.voidworms.ships.filter((entry) => entry.stage !== NEST_STAGE).reduce((sum, entry) => sum + (entry.stage === TITAN_STAGE ? C.titanShipUnits : 1), 0)
}

function ships({ state }: StateRef): number {
	return state.voidworms.ships.filter((entry) => entry.stage !== NEST_STAGE).length
}

function maximumPopulation({ state }: StateRef): number {
	return Math.round(nests({ state }) * C.maxPopulationPerNest * C.scaling)
}

function crisisMaximumPopulation({ state }: StateRef): number {
	return maximumPopulation({ state }) * C.crisisPopulationMult
}

function growthRate({ state, system }: RateParams): number {
	const { homeGrowth, baseGrowth, postCrisisGrowth } = C
	const home = state.voidworms.systems.includes(system) ? homeGrowth : 0
	const after = state.voidworms.phase === "ended" ? postCrisisGrowth : 0
	return Math.max(0, baseGrowth + home + after)
}

function reformTo({ state, entry, stage }: ReformParams): void {
	const fleet = state.fleets.fleets.find((item) => item.ships.some((ship) => ship.id === entry.ship))
	const ship = fleet?.ships.find((item) => item.id === entry.ship)
	if (ship === undefined) return
	const row = CLASSES.get(STAGES[stage]!.id)!
	SHIPS.reform({ state, empire: state.voidworms.empire, ship, kind: row.hull, design: designOf({ state, stage }) })
	entry.stage = stage
}

function refresh({ state }: StateRef): void {
	MODIFIERS.invalidate()
	for (const entry of state.voidworms.ships) {
		if (entry.stage === NEST_STAGE) continue
		reformTo({ state, entry, stage: entry.stage })
	}
}

function sync({ state }: StateRef): KilledShip[] {
	const alive = new Map<number, number>()
	for (const fleet of state.fleets.fleets) {
		if (fleet.empire !== state.voidworms.empire) continue
		for (const ship of fleet.ships) alive.set(ship.id, fleet.system)
	}
	const killed: KilledShip[] = []
	const kept = []
	for (const entry of state.voidworms.ships) {
		const system = alive.get(entry.ship)
		if (system === undefined) {
			killed.push({ stage: entry.stage, system: entry.system })
			continue
		}
		entry.system = system
		kept.push(entry)
	}
	state.voidworms.ships = kept
	return killed
}

function age({ state }: StateRef): void {
	for (const entry of state.voidworms.ships) {
		if (entry.stage === NEST_STAGE) continue
		entry.age += growthRate({ state, system: entry.system }) / C.monthsPerYear
		const stage = stageOf({ age: entry.age })
		if (stage > entry.stage) reformTo({ state, entry, stage })
	}
}

function breed({ state }: StateRef): void {
	const rng = STATE.rng({ state })
	const cap = state.voidworms.phase === "crisis" ? crisisMaximumPopulation({ state }) : maximumPopulation({ state })
	const row = STAGES[TITAN_STAGE]!
	for (const entry of [...state.voidworms.ships]) {
		if (entry.stage !== TITAN_STAGE || state.day < entry.breedAfter || units({ state }) >= cap) continue
		if (rng.random() * 100 >= row.breedChance) continue
		spawn({ state, system: entry.system, stage: SMALL_STAGE, count: 1, age: ageOf({ stage: SMALL_STAGE }) })
		entry.breedAfter = state.day + row.breedCooldown * DAYS_PER_MONTH
	}
}

function removeShip({ state, id }: RemoveParams): void {
	for (const fleet of state.fleets.fleets) {
		const index = fleet.ships.findIndex((ship) => ship.id === id)
		if (index < 0) continue
		fleet.ships.splice(index, 1)
		if (fleet.ships.length === 0) FLEETS.remove({ state, fleet })
		return
	}
}

function cull({ state, limit }: CullParams): void {
	const rng = STATE.rng({ state })
	while (units({ state }) >= limit) {
		const pool = state.voidworms.ships.filter((entry) => entry.stage !== NEST_STAGE)
		const pick = rng.weightedChoice(pool.map((entry) => ({ v: entry, w: entry.stage === TITAN_STAGE ? TITAN_CULL_WEIGHT : entry.stage === SMALL_STAGE || entry.stage === LARGE_STAGE ? BIG_SMALL_CULL_WEIGHT : 1 })))
		if (pick === undefined) return
		state.voidworms.ships = state.voidworms.ships.filter((entry) => entry !== pick)
		removeShip({ state, id: pick.ship })
	}
}

function titanFleets({ state }: StateRef): Fleet[] {
	const titans = new Set(state.voidworms.ships.filter((entry) => entry.stage === TITAN_STAGE).map((entry) => entry.ship))
	return state.fleets.fleets.filter((fleet) => fleet.empire === state.voidworms.empire && fleet.ships.some((ship) => titans.has(ship.id)))
}

export const VOIDWORM_FLEETS = {
	STAGES,
	SMALL_STAGE,
	LARGE_STAGE,
	TITAN_STAGE,
	stageOf,
	ageOf,
	spawn,
	spawnNest,
	nests,
	nestsAt,
	unitsAt,
	units,
	ships,
	maximumPopulation,
	crisisMaximumPopulation,
	refresh,
	sync,
	age,
	breed,
	cull,
	titanFleets,
}
