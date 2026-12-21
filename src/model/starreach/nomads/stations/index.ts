import { ACTOR_ROSTER } from "@/model/starreach/actors/roster"
import type { CreateParams, MaxLayers, RaiderParams, ResolveParams, StationRef } from "@/model/starreach/nomads/stations/types"
import type { StateRef, Waystation } from "@/model/starreach/nomads/types"
import { TABLES } from "@/model/starreach/tables"
import { WAR_GOALS } from "@/model/starreach/war/goals"
import type { GameState } from "@/model/starreach/state/types"
import type { War } from "@/model/starreach/war/types"

const LEVELS = new Map(TABLES.nomads().waystationLevels.map((row) => [row.id, row]))
const DISABLE_HP_FRACTION = 0.5 // events/nomads_events_1.txt:17639 has_hp_percentage <= 0.5
const REENABLE_REPAIR = 1000 // nomads_events_1.txt:2385 and :2400 repair_amount = 1000
const REPAIR_FRACTION = 0.1 // the monthly repair of every other starbase, COMBAT.REPAIR_PER_MONTH
const RAID_GOALS: readonly string[] = ["nomad-raid", "raid-contract"]
const FAUNA_FLAG = "fauna-disabled"

function maxOf({ station }: Pick<StationRef, "station">): MaxLayers {
	const row = LEVELS.get(station.level)!
	return { armor: row.armor, hull: row.hp }
}

function create({ state, empire, system, modules }: CreateParams): Waystation {
	const row = TABLES.nomads().waystationLevels[0]!
	return { id: state.actors.nomads.nextId++, empire, system, level: row.id, modules, order: null, stockpile: {}, disabled: false, armor: row.armor, hull: row.hp }
}

function sideOf({ war, empire }: { war: War; empire: number }): "attackers" | "defenders" | null {
	return war.participants.find((entry) => entry.empire === empire)?.side ?? null
}

function totalWar({ war }: { war: War }): boolean {
	return WAR_GOALS.row({ goal: war.attackerGoal }).totalWar || WAR_GOALS.row({ goal: war.defenderGoal }).totalWar
}

function raidWar({ state, war, shooter }: { state: GameState; war: War; shooter: number }): boolean {
	const owned = (war.attacker === shooter && RAID_GOALS.includes(war.attackerGoal)) || (war.defender === shooter && RAID_GOALS.includes(war.defenderGoal))
	return owned || (totalWar({ war }) && state.governments[shooter]?.nomadic === true)
}

function raider({ state, shooter, owner }: RaiderParams): boolean {
	return state.wars.active.some((war) => {
		const first = sideOf({ war, empire: shooter })
		const second = sideOf({ war, empire: owner })
		return first !== null && second !== null && first !== second && raidWar({ state, war, shooter }) // nomads.8004: a war of the shooter that names the owner and uses a raid goal of the shooter, or a total war of a nomadic shooter; war/records cannot be imported here (it imports combat)
	})
}

function faunaFlag({ station }: Pick<StationRef, "station">): string {
	return `${FAUNA_FLAG}:${station.id}`
}

function resolve({ state, shots }: ResolveParams): void {
	const { nomads } = state.actors
	for (const station of new Set(shots.map((shot) => shot.station))) {
		if (station.disabled) continue
		const empires = shots.filter((shot) => shot.station === station).map((shot) => shot.empire)
		const fauna = empires.some((empire) => ACTOR_ROSTER.kindOf({ state, empire }) === "fauna")
		const hit = empires.some((empire) => raider({ state, shooter: empire, owner: station.empire }))
		if (station.hull <= maxOf({ station }).hull * DISABLE_HP_FRACTION && (fauna || hit)) {
			station.disabled = true // nomads.8004 set_disabled = yes
			station.hull = Math.max(0, station.hull)
			if (fauna) nomads.flags.push({ flag: faunaFlag({ station }), system: station.system, until: Number.MAX_SAFE_INTEGER })
			continue
		}
		if (station.hull <= 0) nomads.waystations = nomads.waystations.filter((entry) => entry !== station)
	}
}

function reenable({ station }: Pick<StationRef, "station">): void {
	if (!station.disabled) return
	station.hull = Math.min(maxOf({ station }).hull, station.hull + REENABLE_REPAIR)
	station.disabled = false
}

function recover({ state }: StateRef): void {
	const { nomads } = state.actors
	for (const station of nomads.waystations) {
		if (!station.disabled) continue
		const flag = nomads.flags.find((entry) => entry.flag === faunaFlag({ station }))
		if (flag === undefined) continue
		const present = state.fleets.fleets.some((fleet) => fleet.system === station.system && fleet.travelLeft === 0 && ACTOR_ROSTER.kindOf({ state, empire: fleet.empire }) === "fauna")
		if (present) continue
		nomads.flags = nomads.flags.filter((entry) => entry !== flag) // nomads.8005 when the fauna fleet leaves the system
		reenable({ station })
	}
}

function month({ state }: StateRef): void {
	for (const station of state.actors.nomads.waystations) {
		if (station.disabled) continue
		const max = maxOf({ station })
		station.armor = Math.min(max.armor, station.armor + max.armor * REPAIR_FRACTION)
		station.hull = Math.min(max.hull, station.hull + max.hull * REPAIR_FRACTION)
	}
}

export const NOMAD_STATIONS = { create, maxOf, resolve, recover, reenable, month }
