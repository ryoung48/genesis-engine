import { FAUNA_SPAWN } from "@/model/starreach/actors/fauna/spawn"
import { ACTOR_FLEETS } from "@/model/starreach/actors/fleet"
import { ACTOR_ROSTER } from "@/model/starreach/actors/roster"
import { ACTOR_SCHEDULE } from "@/model/starreach/actors/schedule"
import { COMMANDS } from "@/model/starreach/commands"
import { FLEETS } from "@/model/starreach/fleets"
import { SITUATION } from "@/model/starreach/situations"
import { TABLES } from "@/model/starreach/tables"
import { WORLD_LANES } from "@/model/starreach/world-change/lanes"
import { WORLD_SYSTEMS } from "@/model/starreach/world-change/systems"
import type { EmpireRef, RecordRef, StateRef } from "@/model/starreach/voidworms/frenzied/types"

const C = TABLES.voidworms().constants[0]
const F = C.frenzied
const TYPE = "situation-frenzied-voidworms"
const ORIGIN = "primal-calling"
const COUNTRY = "frenzied_voidworms"
const NEST = "voidworms-starbase"
const MATURE = "frenzied-voidworms-mature"
const JUVENILE = "frenzied-voidworms-juvenile"
const NYMPH = "frenzied-voidworms-nymph"
const DO_NOTHING = "frenzied-voidworms-do-nothing"
const STIR = "frenzied-voidworms-stir-nests"
const FEED = "frenzied-voidworms-feed-nests"
const INITIALIZER = "frenzied-voidworms" // grand_archive_initializers.txt 391 frenzied_voidworms_system
const MIN_DISTANCE = 20 // events/origin_events_grand_archive.txt 1280
const MAX_DISTANCE = 25 // origin_events_grand_archive.txt 1281
const NEST_SHIPS = 3 // grand_archive_initializers.txt 391-480: three starbase nests per frenzied system
const STIR_ENERGY_COST = 100 // situations/11_grand_archive_situations.txt stir_nests: country_base_energy_produces_add = -100 a month, charged as a stockpile debit
const FEED_MINERAL_COST = 100 // feed_nests: country_base_minerals_produces_add = -100 a month, charged as a stockpile debit

function recordOf({ state, empire }: EmpireRef) {
	return state.voidworms.frenzied.find((entry) => entry.empire === empire)
}

function situationOf({ state, empire }: EmpireRef) {
	return state.situations.active.find((entry) => entry.type === TYPE && entry.empire === empire)
}

function open({ state, record }: RecordRef): void {
	const origin = state.galaxy.homes[record.empire]!
	const { system } = WORLD_SYSTEMS.spawn({ state, origin, initializer: INITIALIZER, hyperlane: false, distance: { min: MIN_DISTANCE, max: MAX_DISTANCE } })
	WORLD_LANES.add({ state, a: system, b: origin })
	record.system = system
	FAUNA_SPAWN.mix({ state, system, country: COUNTRY, mix: [{ design: NEST, count: NEST_SHIPS }], wanders: false })
	SITUATION.start({ state, type: TYPE, empire: record.empire, target: -1 })
}

function wave({ state, record }: RecordRef): void {
	const mix = [{ design: MATURE, count: F.matureBase + F.matureStrength * record.strength }, { design: JUVENILE, count: F.juveniles }, { design: NYMPH, count: F.nymphs }]
	FAUNA_SPAWN.mix({ state, system: record.system, country: COUNTRY, mix, wanders: false })
	const spawned = state.actors.fauna.fleets.at(-1)!
	const fleet = ACTOR_FLEETS.find({ state, id: spawned.fleet })
	if (fleet !== undefined) COMMANDS.apply({ state, command: { kind: "move-fleet", empire: fleet.empire, fleet: fleet.id, stops: [state.galaxy.homes[record.empire]!] } })
	record.strength += 1
	state.voidworms.stats.frenziedWaves += 1
}

function hostilityStep({ state, record }: RecordRef): void {
	const approach = situationOf({ state, empire: record.empire })?.approach ?? DO_NOTHING
	if (approach === DO_NOTHING && record.hostility < C.frenziedHostilityMax) record.hostility += C.frenziedNothingProgress
	if (approach === STIR && record.hostility < C.frenziedHostilityMax) record.hostility += C.frenziedStirProgress
	if (approach === FEED && record.hostility > C.frenziedHostilityMin) record.hostility += C.frenziedFeedProgress
	const stock = state.stockpiles[record.empire]!.resources
	if (approach === STIR) stock.energy = Math.max(0, stock.energy - STIR_ENERGY_COST)
	if (approach === FEED) stock.minerals = Math.max(0, stock.minerals - FEED_MINERAL_COST)
}

function pacify({ state, record }: RecordRef): void {
	for (const entry of state.actors.fauna.fleets.filter((item) => item.country === COUNTRY && item.home === record.system)) {
		const fleet = FLEETS.find({ state, id: entry.fleet })
		if (fleet !== undefined) ACTOR_FLEETS.disband({ state, fleet })
	}
}

function resolve({ state, record }: RecordRef): void {
	if (record.hostility >= C.frenziedHostileThreshold) record.outcome = "enraged"
	else if (record.hostility <= C.frenziedPacifiedThreshold) {
		record.outcome = "pacified"
		pacify({ state, record })
	}
}

function running({ state, record }: RecordRef): void {
	if (situationOf({ state, empire: record.empire }) === undefined) {
		if (state.situations.records.some((entry) => entry.type === TYPE && entry.empire === record.empire)) resolve({ state, record })
		return
	}
	hostilityStep({ state, record })
	if (record.hostility >= C.frenziedHostileThreshold) tickWave({ state, record })
}

function tickWave({ state, record }: RecordRef): void {
	record.monthsSinceWave += 1
	if (record.monthsSinceWave < F.waveMonths) return
	record.monthsSinceWave = 0
	wave({ state, record })
}

function month({ state }: StateRef): void {
	for (let empire = 0; empire < state.galaxy.homes.length; empire++) {
		if (ACTOR_ROSTER.kindOf({ state, empire }) !== "regular" || state.empireTypes[empire]?.origin !== ORIGIN || recordOf({ state, empire }) !== undefined) continue
		if (ACTOR_SCHEDULE.midYears({ state }) > 0) state.voidworms.frenzied.push({ empire, system: -1, hostility: 0, monthsSinceWave: 0, strength: 0, startDay: state.day + F.startDelayDays, outcome: "running" })
	}
	for (const record of state.voidworms.frenzied) {
		if (record.system < 0) {
			if (state.day >= record.startDay) open({ state, record })
		} else if (record.outcome === "running") running({ state, record })
		else if (record.outcome === "enraged") tickWave({ state, record })
	}
}

export const VOIDWORM_FRENZIED = { month, recordOf }
