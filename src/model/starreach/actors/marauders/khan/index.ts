import { CRISIS } from "@/model/starreach/actors/crisis"
import { ACTOR_FLEETS } from "@/model/starreach/actors/fleet"
import { CLANS } from "@/model/starreach/actors/marauders/clans"
import type { ClanParams, CountParams, FleetParams, RecordRef, StateRef } from "@/model/starreach/actors/marauders/khan/types"
import { SATRAPY } from "@/model/starreach/actors/marauders/khan/satrapy"
import { SUCCESSION } from "@/model/starreach/actors/marauders/khan/succession"
import { ACTOR_ROSTER } from "@/model/starreach/actors/roster"
import { ACTOR_SCHEDULE } from "@/model/starreach/actors/schedule"
import type { CrisisRecord } from "@/model/starreach/actors/types"
import { FLEET_POWER } from "@/model/starreach/fleets/power"
import { STATE } from "@/model/starreach/state"
import { TABLES } from "@/model/starreach/tables"

const C = TABLES.actors().constants[0]
const MARAUDERS = TABLES.actors().marauders
const KHAN_TYPE = "khan"
const KHAN_CIVICS = ["great-khans-vision"]
const MARAUDER_FLEETS = 3

function record({ state }: StateRef): CrisisRecord | undefined {
	const { khan } = state.actors
	return khan.status === "alive" || khan.status === "exiled" ? khan.record : undefined
}

function meanYears({ state, count }: CountParams): number {
	let years = C.khanMeanYears
	if (ACTOR_SCHEDULE.midYears({ state }) >= C.khanLateYears) years *= C.khanLateFactor
	if (count === 2) years *= C.khanPairFactor
	if (count >= 3) years *= C.khanTrioFactor
	return years
}

function monthlyOdds({ state, count }: CountParams): number {
	return ACTOR_SCHEDULE.monthlyChance({ meanMonths: meanYears({ state, count }) * ACTOR_SCHEDULE.MONTHS_PER_YEAR })
}

function eligible({ state }: StateRef): boolean {
	return state.actors.khan.status === "none" && ACTOR_SCHEDULE.midYears({ state }) >= C.khanMidYears && ACTOR_SCHEDULE.endYears({ state }) < 0
}

function homeOf({ state }: StateRef): number {
	const { empire } = state.actors.khan.record
	const home = state.galaxy.homes[empire]!
	if (state.galaxy.systemOwner[home] === empire) return home
	return state.galaxy.systemOwner.findIndex((owner) => owner === empire)
}

function leaderFleet({ state, counts }: FleetParams): number {
	return ACTOR_FLEETS.spawnCounts({ state, empire: state.actors.khan.record.empire, system: homeOf({ state }), counts }).id
}

function schedule({ state }: StateRef): void {
	const { khan } = state.actors
	const rng = STATE.rng({ state })
	khan.noDieUntil = state.day + C.khanNoDieDays
	khan.diesDay = state.day + C.khanOldAgeDays + Math.floor(rng.random() * C.khanOldAgeRandomDays)
}

function awaken({ state, clan }: ClanParams): void {
	const { khan } = state.actors
	ACTOR_ROSTER.recordOf({ state, empire: clan })!.kind = "horde"
	khan.status = "alive"
	khan.defeats = 0
	state.governments[clan]!.civics = [...KHAN_CIVICS] // marauder_scripted_effects.txt:1354-1356
	khan.satraps = []
	khan.nextAuxiliary = -1
	khan.record = { ...CRISIS.blank(), empire: clan, type: KHAN_TYPE, spawnDay: state.day, nextReinforce: state.day + C.khanReinforceFirstDays }
	khan.startDay = state.day
	khan.fleet = leaderFleet({ state, counts: MARAUDERS.khanFleets.first })
	for (let fleet = 0; fleet < MARAUDER_FLEETS; fleet++) leaderFleet({ state, counts: MARAUDERS.khanFleets.marauder })
	schedule({ state })
}

function stir({ state }: StateRef): void {
	if (!eligible({ state })) return
	const clans = CLANS.dormant({ state })
	const rng = STATE.rng({ state })
	const chance = monthlyOdds({ state, count: clans.length })
	for (const clan of clans) {
		if (rng.random() < chance) {
			awaken({ state, clan })
			return
		}
	}
}

function reinforce({ state, record: horde }: RecordRef): void {
	if (state.day < horde.nextReinforce) return
	const cap = C.khanFleetPowerCaps[Math.min(C.khanFleetPowerCaps.length - 1, Math.max(0, C.difficulty - C.khanCapBaseDifficulty))]!
	if (FLEET_POWER.ofEmpire({ state, empire: horde.empire }) <= cap) leaderFleet({ state, counts: MARAUDERS.khanFleets.marauder })
	horde.nextReinforce = state.day + C.khanReinforceDays
}

function dies({ state }: StateRef): boolean {
	const { khan } = state.actors
	if (state.day >= khan.diesDay) return true
	return state.day >= khan.noDieUntil && STATE.rng({ state }).random() < C.khanOtherDeathChance
}

function fall({ state }: StateRef): void {
	const { khan } = state.actors
	const rng = STATE.rng({ state })
	khan.status = "dead"
	khan.splinterDay = state.day + C.khanSplinterDays + Math.floor(rng.random() * C.khanSplinterRandomDays)
}

function defeat({ state }: StateRef): void {
	const { khan } = state.actors
	khan.defeats += 1
	if (khan.defeats > 1 || homeOf({ state }) < 0) {
		fall({ state })
		return
	}
	khan.status = "exiled"
	khan.returnDay = state.day + C.khanReturnDays + Math.floor(STATE.rng({ state }).random() * C.khanReturnRandomDays)
}

function comeback({ state }: StateRef): void {
	const { khan } = state.actors
	if (state.day < khan.returnDay) return
	if (homeOf({ state }) < 0) {
		fall({ state })
		return
	}
	khan.status = "alive"
	khan.fleet = leaderFleet({ state, counts: MARAUDERS.khanFleets.second })
	leaderFleet({ state, counts: MARAUDERS.khanFleets.marauder })
}

function campaign({ state }: StateRef): void {
	const { khan } = state.actors
	if (khan.status === "alive" && ACTOR_FLEETS.find({ state, id: khan.fleet }) === undefined) defeat({ state })
	if (khan.status === "alive" && dies({ state })) fall({ state })
	if (khan.status === "exiled") comeback({ state })
	const horde = record({ state })
	if (horde === undefined) return
	reinforce({ state, record: horde })
	CRISIS.declareWars({ state, record: horde })
	CRISIS.conquer({ state, record: horde })
	SATRAPY.month({ state })
}

function month({ state }: StateRef): void {
	const { khan } = state.actors
	if (khan.status === "none") stir({ state })
	else if (khan.status === "dead" && state.day >= khan.splinterDay) SUCCESSION.splinter({ state })
	else campaign({ state })
}

export const KHAN = { record, month, monthlyOdds }
