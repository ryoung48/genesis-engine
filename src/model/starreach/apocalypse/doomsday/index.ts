import { ACTOR_ROSTER } from "@/model/starreach/actors/roster"
import { EVENT_ROLLS } from "@/model/starreach/events/rolls"
import { MODIFIERS } from "@/model/starreach/modifiers"
import { OFFERS } from "@/model/starreach/research/offers"
import { SECTOR_RECORDS } from "@/model/starreach/sectors/records"
import { TABLES } from "@/model/starreach/tables"
import { PLANET_EFFECTS } from "@/model/starreach/apocalypse/effects"
import { PLANET_KILLERS } from "@/model/starreach/apocalypse/weapons"
import type { DoomsdayRecord, EmpireRef, StageRef, StateRef, WaitRef } from "@/model/starreach/apocalypse/types"

const CONSTANTS = TABLES.apocalypse().constants[0]
const ORIGIN = "doomsday"
const FIRST_STAGE = 1
const LAST_MODIFIER_STAGE = 5
const FINAL_STAGE = 6
const FOREVER = Number.MAX_SAFE_INTEGER
const DESTROYER = "cracker"

function waitDays({ state, empire, stage }: WaitRef): number {
	const rng = EVENT_ROLLS.rng({ state, key: `doomsday:${empire}:${stage}` })
	if (stage === FIRST_STAGE) return CONSTANTS.doomsdayFirstDays
	if (stage === FINAL_STAGE) return CONSTANTS.doomsdayFinalDays + rng.randint(0, CONSTANTS.doomsdayFinalRandomDays)
	return CONSTANTS.doomsdayStageDays + rng.randint(0, CONSTANTS.doomsdayStageRandomDays)
}

function setModifier({ state, empire, record, next }: StageRef): void {
	state.apocalypse.bodyModifiers = state.apocalypse.bodyModifiers.filter((entry) => entry.body !== record.body || !entry.id.startsWith("doomsday-"))
	if (next >= 2) state.apocalypse.bodyModifiers.push({ body: record.body, id: `doomsday-${Math.min(next, LAST_MODIFIER_STAGE)}`, until: FOREVER })
	record.stage = next
	record.nextDay = state.day + waitDays({ state, empire, stage: next })
	MODIFIERS.invalidate()
}

function destroy({ state, empire, record }: EmpireRef & { record: DoomsdayRecord }): void {
	state.apocalypse.bodyModifiers = state.apocalypse.bodyModifiers.filter((entry) => entry.body !== record.body || !entry.id.startsWith("doomsday-"))
	const row = PLANET_KILLERS.row({ weapon: DESTROYER })!
	if (state.worlds.bodies.classId[record.body] !== "shattered") PLANET_EFFECTS.run({ state, empire, row, body: record.body })
	record.done = true
	MODIFIERS.invalidate()
}

function start({ state, empire }: EmpireRef): void {
	const capital = SECTOR_RECORDS.coreOf({ state, empire })?.capital
	const colony = capital === undefined ? undefined : state.colonies[capital]
	if (colony === undefined) return
	const record: DoomsdayRecord = { empire, body: colony.body, stage: FIRST_STAGE, nextDay: state.day + waitDays({ state, empire, stage: FIRST_STAGE }), done: false }
	state.apocalypse.doomsday.push(record)
}

function month({ state }: StateRef): void {
	for (let empire = 0; empire < state.galaxy.homes.length; empire++) {
		if (ACTOR_ROSTER.kindOf({ state, empire }) !== "regular") continue
		if (!state.apocalypse.doomsday.some((entry) => entry.empire === empire) && OFFERS.context({ state, empire }).origin === ORIGIN) start({ state, empire })
	}
	for (const record of state.apocalypse.doomsday) {
		if (record.done || state.day < record.nextDay) continue
		if (record.stage === FINAL_STAGE) destroy({ state, empire: record.empire, record })
		else setModifier({ state, empire: record.empire, record, next: record.stage + 1 })
	}
}

export const DOOMSDAY = { month }
