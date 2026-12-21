import { FALLEN } from "@/model/starreach/actors/fallen"
import { ACTOR_ROSTER } from "@/model/starreach/actors/roster"
import { ACTOR_SCHEDULE } from "@/model/starreach/actors/schedule"
import type { EmpireRef, SideParams, StateRef, WeightParams } from "@/model/starreach/actors/war-in-heaven/types"
import type { WarInHeavenSide } from "@/model/starreach/actors/types"
import { COMMANDS } from "@/model/starreach/commands"
import { RELATIONS } from "@/model/starreach/diplomacy/relations"
import { FLEET_POWER } from "@/model/starreach/fleets/power"
import { STATE } from "@/model/starreach/state"
import { TABLES } from "@/model/starreach/tables"
import { WAR_RECORDS } from "@/model/starreach/war/records"

const C = TABLES.actors().constants[0]
const FALLEN_ROWS = new Map(TABLES.actors().fallenTypes.map((row) => [row.id, row]))
const MACHINE_ARCHETYPE = "machine"
const NEUTRAL = "league" as const

function dormantRivals({ state }: StateRef): number[] {
	return ACTOR_ROSTER.ofKind({ state, kind: "fallen" }).filter((record) => FALLEN_ROWS.get(record.type)!.archetype !== MACHINE_ARCHETYPE && !state.wars.eliminated.includes(record.empire)).map((record) => record.empire)
}

function firstSleeper({ state }: StateRef): number {
	const awake = ACTOR_ROSTER.ofKind({ state, kind: "awakened" }).filter((record) => !state.wars.eliminated.includes(record.empire))
	return awake.length === 0 ? -1 : awake.reduce((best, record) => (record.awakenedDay < best.awakenedDay ? record : best)).empire
}

function mighty({ state, empire }: EmpireRef): boolean {
	return FLEET_POWER.ofEmpire({ state, empire }) > C.wihMinFleetPower
}

function lapsed({ state }: StateRef): boolean {
	const { warInHeaven } = state.actors
	return state.wars.eliminated.includes(warInHeaven.first) || state.wars.eliminated.includes(warInHeaven.rival)
}

function stir({ state }: StateRef): void {
	const first = firstSleeper({ state })
	if (first < 0) return
	const rivals = dormantRivals({ state }).filter((empire) => empire !== first && WAR_RECORDS.warsOf({ state, empire }).length === 0 && mighty({ state, empire }))
	if (rivals.length === 0) return
	const rng = STATE.rng({ state })
	if (rng.random() >= ACTOR_SCHEDULE.monthlyChance({ meanMonths: C.wihRivalMeanYears * ACTOR_SCHEDULE.MONTHS_PER_YEAR })) return
	const rival = rng.choice(rivals)
	FALLEN.awaken({ state, empire: rival })
	const { warInHeaven } = state.actors
	warInHeaven.status = "rival-waking"
	warInHeaven.first = first
	warInHeaven.rival = rival
	warInHeaven.noWarsUntil = state.day + C.wihNoWarsDays
	warInHeaven.timerUntil = state.day + C.wihTimerDays
}

function weight({ state, empire, champion }: WeightParams): number {
	const jumps = RELATIONS.borderDistance({ state, a: empire, b: champion })
	if (jumps === 1) return C.wihSideWeight * C.wihNeighbourFactor
	return jumps >= 0 && jumps <= C.wihNearJumps ? C.wihSideWeight * C.wihNearFactor : C.wihSideWeight
}

function choose({ state, empire }: SideParams): WarInHeavenSide {
	const { warInHeaven } = state.actors
	const options = [
		{ v: "first" as const, w: weight({ state, empire, champion: warInHeaven.first }) },
		{ v: "rival" as const, w: weight({ state, empire, champion: warInHeaven.rival }) },
		{ v: NEUTRAL, w: C.wihSideWeight },
	]
	return STATE.rng({ state }).weightedChoice(options)!
}

function enlist({ state }: StateRef): void {
	const { warInHeaven } = state.actors
	const war = WAR_RECORDS.between({ state, a: warInHeaven.rival, b: warInHeaven.first })[0]!
	for (let empire = 0; empire < state.galaxy.homes.length; empire++) {
		if (ACTOR_ROSTER.kindOf({ state, empire }) !== "regular" || state.wars.eliminated.includes(empire)) continue
		const side = choose({ state, empire })
		warInHeaven.sides.push({ empire, side })
		if (side === NEUTRAL || WAR_RECORDS.participant({ war, empire }) !== undefined) continue
		WAR_RECORDS.enroll({ state, war, empire, side: side === "rival" ? "attackers" : "defenders" })
	}
	WAR_RECORDS.link({ state, war })
}

function declare({ state }: StateRef): void {
	const { warInHeaven } = state.actors
	if (state.day < warInHeaven.timerUntil || !mighty({ state, empire: warInHeaven.first }) || !mighty({ state, empire: warInHeaven.rival })) return
	if (STATE.rng({ state }).random() >= ACTOR_SCHEDULE.monthlyChance({ meanMonths: C.wihWarMeanYears * ACTOR_SCHEDULE.MONTHS_PER_YEAR })) return
	RELATIONS.meet({ state, a: warInHeaven.rival, b: warInHeaven.first })
	COMMANDS.apply({ state, command: { kind: "declare-war", empire: warInHeaven.rival, target: warInHeaven.first, goal: "war-in-heaven" } })
	if (WAR_RECORDS.between({ state, a: warInHeaven.rival, b: warInHeaven.first }).length === 0) return
	warInHeaven.status = "ongoing"
	enlist({ state })
}

function month({ state }: StateRef): void {
	const { warInHeaven } = state.actors
	if (warInHeaven.status === "idle") stir({ state })
	else if (warInHeaven.status === "rival-waking") {
		if (lapsed({ state })) warInHeaven.status = "ended"
		else declare({ state })
	} else if (warInHeaven.status === "ongoing" && (lapsed({ state }) || WAR_RECORDS.between({ state, a: warInHeaven.rival, b: warInHeaven.first }).length === 0)) warInHeaven.status = "ended"
}

function noWars({ state }: StateRef): boolean {
	return state.actors.warInHeaven.noWarsUntil > state.day
}

export const WAR_IN_HEAVEN = { month, noWars }
