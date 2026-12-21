import { ACTOR_FLEETS } from "@/model/starreach/actors/fleet"
import { CLANS } from "@/model/starreach/actors/marauders/clans"
import type { FactorParams, StateRef, SubmitParams } from "@/model/starreach/actors/marauders/khan/satrapy/types"
import { ACTOR_SCHEDULE } from "@/model/starreach/actors/schedule"
import { PERSONALITY } from "@/model/starreach/diplomacy/relations/personality"
import { SUBJECT_RECORDS } from "@/model/starreach/diplomacy/subjects/records"
import { SUBJECTS } from "@/model/starreach/diplomacy/subjects"
import { FLEET_POWER } from "@/model/starreach/fleets/power"
import { NAVAL } from "@/model/starreach/starbases/naval"
import { STATE } from "@/model/starreach/state"
import { TABLES } from "@/model/starreach/tables"
import { WAR_PEACE } from "@/model/starreach/war/peace"
import { WAR_RECORDS } from "@/model/starreach/war/records"

const C = TABLES.actors().constants[0]
const MARAUDERS = TABLES.actors().marauders
const PRESET = "satrapy"
const TRADER = "peaceful-traders"
const WARRIOR = "honorbound-warriors"
const ISOLATIONIST = "xenophobic-isolationists"
const HALF = 0.5
const TENTH = 0.1
const WARRIOR_FACTOR = 3
const ISOLATIONIST_FACTOR = 2
const AUXILIARY_STEPS = [C.satrapyAuxiliarySmall, C.satrapyAuxiliaryMedium, C.satrapyAuxiliaryLarge]

function lostBy({ state, empire }: SubmitParams): number {
	return state.actors.khan.record.taken.filter((entry) => entry.from === empire).length
}

function meanMonths({ state, empire, lost }: FactorParams): number {
	let factor = 1
	if (lost > C.satrapyLostHalf) factor *= HALF
	if (lost > C.satrapyLostTenth) factor *= TENTH
	const id = PERSONALITY.of({ state, empire }).id
	if (id === TRADER) factor *= HALF
	if (id === WARRIOR) factor *= WARRIOR_FACTOR
	if (id === ISOLATIONIST) factor *= ISOLATIONIST_FACTOR
	return C.satrapyMeanYears * ACTOR_SCHEDULE.MONTHS_PER_YEAR * factor
}

function submit({ state, empire }: SubmitParams): void {
	const { khan } = state.actors
	const horde = khan.record.empire
	for (const war of WAR_RECORDS.between({ state, a: horde, b: empire })) WAR_PEACE.settle({ state, war, winner: null, how: "agreed" })
	SUBJECTS.create({ state, overlord: horde, subject: empire, preset: PRESET })
	khan.satraps.push(empire)
	if (khan.nextAuxiliary < 0) khan.nextAuxiliary = state.day + C.satrapyAuxiliaryDays + Math.floor(STATE.rng({ state }).random() * C.satrapyAuxiliaryRandomDays)
	ACTOR_FLEETS.spawnCounts({ state, empire: horde, system: state.galaxy.homes[empire]!, counts: MARAUDERS.garrisonFleet })
}

function volunteers({ state }: StateRef): void {
	const { khan } = state.actors
	const horde = khan.record.empire
	const rng = STATE.rng({ state })
	const power = FLEET_POWER.ofEmpire({ state, empire: horde })
	for (const empire of CLANS.regulars({ state })) {
		const lost = lostBy({ state, empire })
		if (lost <= C.satrapyMinLost || WAR_RECORDS.between({ state, a: horde, b: empire }).length === 0 || FLEET_POWER.ofEmpire({ state, empire }) >= power) continue
		if (rng.random() < 1 - 0.5 ** (1 / meanMonths({ state, empire, lost }))) submit({ state, empire })
	}
}

function tier({ state, empire }: SubmitParams): number {
	const cap = NAVAL.cap({ state, empire })
	const step = AUXILIARY_STEPS.findIndex((limit) => cap < limit)
	return step < 0 ? MARAUDERS.auxiliaries.length - 1 : step
}

function auxiliaries({ state }: StateRef): void {
	const { khan } = state.actors
	if (khan.satraps.length === 0 || state.day < khan.nextAuxiliary) return
	const horde = khan.record.empire
	for (const empire of khan.satraps) {
		ACTOR_FLEETS.spawnCounts({ state, empire: horde, system: state.galaxy.homes[empire]!, counts: MARAUDERS.auxiliaries[tier({ state, empire })]!.fleet })
	}
	khan.nextAuxiliary = state.day + C.satrapyAuxiliaryDays + Math.floor(STATE.rng({ state }).random() * C.satrapyAuxiliaryRandomDays)
}

function release({ state }: StateRef): void {
	const { khan } = state.actors
	for (const empire of khan.satraps) if (SUBJECT_RECORDS.overlordOf({ state, subject: empire }) === khan.record.empire) SUBJECTS.release({ state, subject: empire })
	khan.satraps = []
}

function month({ state }: StateRef): void {
	volunteers({ state })
	auxiliaries({ state })
}

export const SATRAPY = { month, release }
