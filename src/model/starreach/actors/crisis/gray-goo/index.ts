import { CRISIS } from "@/model/starreach/actors/crisis"
import { ACTOR_FLEETS } from "@/model/starreach/actors/fleet"
import { ACTOR_HOSTILITY } from "@/model/starreach/actors/hostility"
import type { BombardedParams, PlaceParams, RecordRef, RoamerParams, StateRef } from "@/model/starreach/actors/crisis/gray-goo/types"
import type { CrisisRecord } from "@/model/starreach/actors/types"
import { DEVASTATION } from "@/model/starreach/armies/devastation"
import { PLANET_EFFECTS } from "@/model/starreach/apocalypse/effects"
import { COLONY } from "@/model/starreach/colonies"
import { COMMANDS } from "@/model/starreach/commands"
import { MODIFIERS } from "@/model/starreach/modifiers"
import { STATE } from "@/model/starreach/state"
import { TABLES } from "@/model/starreach/tables"
import type { PlanetKillerRow } from "@/model/starreach/tables/types"

const C = TABLES.actors().constants[0]
const GOO = TABLES.actors().grayGoo
const ROW = CRISIS.rowOf({ type: "gray-goo" })
const FACTORY_TEMPLATE = "lcluster-5"
const CLUSTER_PREFIX = "lcluster-"
const GOO_CLASS = "gray-goo"
const DEVASTATION_TO_GOO = 100 // events/gray_goo_events.txt:292 graygoo.2 planet_devastation >= 100
const FACTORY_SHIP = "graygoo-factory"
const MOTHERSHIP = "graygoo-mothership"
const INTERDICTOR = "graygoo-interdictor"
const DEVASTATE_EFFECTS: PlanetKillerRow["effects"] = [{ op: "kill-pops", who: "all" }, { op: "destroy-colony" }, { op: "set-class", to: GOO_CLASS }]
const DEVASTATE_ROW: PlanetKillerRow = { ...TABLES.apocalypse().weapons[0]!, effects: DEVASTATE_EFFECTS }

function recordOf({ state }: StateRef): CrisisRecord | undefined {
	return state.actors.midCrises.find((record) => record.type === ROW.id)
}

function triggered({ state }: StateRef): boolean {
	return state.lcluster.opened && state.lcluster.hooks.includes(ROW.hook)
}

function clusterSystems({ state }: StateRef): number[] {
	const found: number[] = []
	for (let system = 0; system < state.galaxy.systemCount; system++) {
		if (state.worlds.systems.template[system]!.startsWith(CLUSTER_PREFIX)) found.push(system)
	}
	return found
}

function factorySystem({ state }: StateRef): number {
	return clusterSystems({ state }).find((system) => state.worlds.systems.template[system] === FACTORY_TEMPLATE) ?? state.lcluster.nexus
}

function gateSystems({ state }: StateRef): number[] {
	const { gates, opener } = state.lcluster
	const outside = gates.filter((gate) => state.galaxy.systemOwner[gate] !== opener)
	return gates.length > 1 && outside.length > 0 ? outside : gates
}

function gooWorlds({ state }: StateRef): number[] {
	const { bodies } = state.worlds
	const found = new Set<number>()
	const cluster = new Set(clusterSystems({ state }))
	bodies.classId.forEach((classId, body) => {
		if (classId === GOO_CLASS && cluster.has(bodies.system[body]!)) found.add(bodies.system[body]!)
	})
	return [...found]
}

function tempest({ state, record, system }: PlaceParams): number {
	return ACTOR_FLEETS.spawnCounts({ state, empire: record.empire, system, counts: GOO.fleet }).id
}

function roamer({ state, record, index, system }: RoamerParams): number {
	const row = GOO.roamers[index]!
	const counts = [{ ship: INTERDICTOR, count: row.interdictors }]
	if (C.difficulty > row.mothershipAboveDifficulty) counts.unshift({ ship: MOTHERSHIP, count: 1 })
	return ACTOR_FLEETS.spawnCounts({ state, empire: record.empire, system, counts }).id
}

function spawn({ state }: StateRef): void {
	const rng = STATE.rng({ state })
	const home = factorySystem({ state })
	if (home < 0) return
	const record = CRISIS.create({ state, row: ROW, system: home })
	state.actors.midCrises.push(record)
	record.nextReinforce = state.day + GOO.waveDays
	record.factory = ACTOR_FLEETS.spawnCounts({ state, empire: record.empire, system: home, counts: [{ ship: FACTORY_SHIP, count: 1 }] }).id
	for (let fleet = 0; fleet < GOO.garrisonFleets; fleet++) record.garrison.push(tempest({ state, record, system: home }))
	for (const system of gooWorlds({ state })) record.garrison.push(tempest({ state, record, system }))
	const systems = clusterSystems({ state })
	for (let index = 0; index < GOO.roamers.length; index++) record.roamers.push(roamer({ state, record, index, system: rng.choice(systems) }))
	for (const gate of gateSystems({ state })) record.garrison.push(tempest({ state, record, system: gate }))
	ACTOR_HOSTILITY.sync({ state })
}

function occupied({ state, record }: RecordRef): boolean {
	return clusterSystems({ state }).some((system) => {
		const owner = state.galaxy.systemOwner[system]!
		return owner >= 0 && owner !== record.empire
	})
}

function wave({ state, record }: RecordRef): void {
	if (state.day < record.nextReinforce) return
	record.nextReinforce = state.day + GOO.waveDays
	if (occupied({ state, record })) {
		const home = factorySystem({ state })
		for (let fleet = 0; fleet < GOO.factoryReinforceFleets; fleet++) record.garrison.push(tempest({ state, record, system: home }))
		return
	}
	for (const gate of gateSystems({ state })) record.garrison.push(tempest({ state, record, system: gate }))
}

function roam({ state, record }: RecordRef): void {
	const rng = STATE.rng({ state })
	const systems = clusterSystems({ state })
	for (const id of record.roamers) {
		const fleet = ACTOR_FLEETS.find({ state, id })
		if (fleet === undefined || fleet.travelLeft > 0 || fleet.route.length > 0) continue
		const target = rng.choice(systems.filter((system) => system !== fleet.system))
		COMMANDS.apply({ state, command: { kind: "move-fleet", empire: record.empire, fleet: fleet.id, stops: [target] } })
	}
}

function bombarded({ state, colony, bomber }: BombardedParams): void {
	const record = recordOf({ state })
	if (record === undefined || record.defeated || bomber !== record.empire) return
	const entry = state.colonies[colony]!
	if (DEVASTATION.of({ state, colony }) < DEVASTATION_TO_GOO || COLONY.totalPops({ groups: entry.groups }) === 0) return
	PLANET_EFFECTS.run({ state, empire: record.empire, row: DEVASTATE_ROW, body: entry.body })
	MODIFIERS.invalidate()
}

function victory({ state, record }: RecordRef): void {
	for (const fleet of ACTOR_FLEETS.ofEmpire({ state, empire: record.empire })) ACTOR_FLEETS.disband({ state, fleet })
	CRISIS.defeat({ state, record })
}

function month({ state }: StateRef): void {
	const record = recordOf({ state })
	if (record === undefined) {
		if (triggered({ state })) spawn({ state })
		return
	}
	if (record.defeated) return
	if (ACTOR_FLEETS.find({ state, id: record.factory }) === undefined) {
		victory({ state, record })
		return
	}
	wave({ state, record })
	roam({ state, record })
}

export const GRAY_GOO = { recordOf, month, bombarded }
