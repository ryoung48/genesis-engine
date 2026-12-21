import { ACTOR_ROSTER } from "@/model/starreach/actors/roster"
import { ACTOR_SCHEDULE } from "@/model/starreach/actors/schedule"
import { GALACTIC_FLAGS } from "@/model/starreach/diplomacy/community/flags"
import { EVENT_ROLLS } from "@/model/starreach/events/rolls"
import { FLAGS } from "@/model/starreach/flags"
import { MODIFIERS } from "@/model/starreach/modifiers"
import { SHROUD_CONTACT } from "@/model/starreach/shroud/contact"
import { SHROUD_CYCLE } from "@/model/starreach/shroud/cycle"
import { SHROUD_DELVE } from "@/model/starreach/shroud/delve"
import type { Answered, AnswerParams, EmpireRef } from "@/model/starreach/shroud/great/types"
import { TABLES } from "@/model/starreach/tables"

const TABLE = TABLES.shroud()
const C = TABLE.constants[0]
const MAJORS = TABLE.patrons.filter((row) => row.category === "major")
const WHISPERERS = "whisperers"
const ENDBRINGERS = "endbringers"
const END_OF_THE_CYCLE = "end-of-the-cycle"
const EOTC_CRISIS_FLAG = "crisis_level:crisis_level_5"
const EOTC_KNIGHTS_FLAG = "knights_met_end_of_cycle"

function chance({ state }: { state: EmpireRef["state"] }): number {
	return Math.min(C.greatRollMax, Math.max(1, ACTOR_SCHEDULE.midYears({ state }) * C.greatRollPerYear + C.greatRollBase)) / 100
}

function others({ state, empire }: EmpireRef): number[] {
	return state.shroud.map((_, index) => index).filter((index) => index !== empire)
}

function cycleWeight({ state, empire }: EmpireRef): number {
	if (GALACTIC_FLAGS.has({ state, flag: "no_end_of_cycle" }) || GALACTIC_FLAGS.has({ state, flag: "end_of_the_cycle_rolled" })) return 0
	const rivals = others({ state, empire })
	if (rivals.some((index) => state.empireTypes[index]?.origin === ENDBRINGERS)) return 0
	let weight = C.greatEndOfCycleWeight
	if (rivals.some((index) => FLAGS.value({ state, empire: index, flag: EOTC_CRISIS_FLAG }) > 0)) weight *= 2
	if (FLAGS.value({ state, empire, flag: EOTC_KNIGHTS_FLAG }) > 0) weight *= 5
	return weight
}

function roll({ state, empire }: EmpireRef): void {
	const held = state.shroud[empire]!
	if (held.greatRolled || ACTOR_SCHEDULE.midYears({ state }) < 0) return
	if (!MAJORS.every((row) => SHROUD_CONTACT.relation({ state, empire, patron: row.id }) === "completed")) return
	const rng = EVENT_ROLLS.rng({ state, key: `shroud-great:${empire}:${state.day}` })
	if (rng.random() >= chance({ state })) return
	held.greatRolled = true
	const weights = [state.empireTypes[empire]!.origin === ENDBRINGERS ? 0 : C.greatWhisperersWeight, cycleWeight({ state, empire })]
	const index = rng.weightedIndex({ length: weights.length, weightAt: (at) => weights[at]! })
	if (index < 0) return
	held.log.push({ day: state.day, event: index === 0 ? `great:${WHISPERERS}` : `great:${END_OF_THE_CYCLE}` })
	if (index === 0) SHROUD_CONTACT.encounter({ state, empire, patron: WHISPERERS })
	else SHROUD_CYCLE.offered({ state, empire })
}

function refuseWhisperers({ state, empire }: EmpireRef): void {
	const held = state.shroud[empire]!
	held.greatPending = ""
	SHROUD_DELVE.run({ state, empire, ops: TABLE.delve.greatRefusal, rng: EVENT_ROLLS.rng({ state, key: `shroud-great-refusal:${empire}` }) })
}

function replacement({ state, empire, replace }: EmpireRef & { replace: string }): string {
	const held = state.shroud[empire]!
	return MAJORS.some((row) => row.id === held.patron) ? held.patron : replace
}

function replaceBy({ state, empire, patron }: EmpireRef & { patron: string }): void {
	const held = state.shroud[empire]!
	const covenant = held.patron === patron
	if (covenant) held.patron = ""
	held.replaced = patron
	held.greatPending = ""
	held.delta[WHISPERERS] = C.replaceAttunement - (held.base[WHISPERERS] ?? 0)
	FLAGS.raise({ state, empire, flag: `${patron}_betrayal` })
	if (covenant) {
		FLAGS.raise({ state, empire, flag: "broke_covenant" })
		SHROUD_DELVE.run({ state, empire, ops: TABLE.delve.brokenCovenant, rng: EVENT_ROLLS.rng({ state, key: `shroud-broken:${empire}` }) })
	}
	MODIFIERS.invalidate()
}

function settle({ state, empire }: EmpireRef): void {
	const held = state.shroud[empire]!
	if (held.greatDone || SHROUD_CONTACT.relation({ state, empire, patron: WHISPERERS }) !== "completed") return
	held.greatDone = true
	if (ACTOR_ROSTER.runsAi({ state, empire })) refuseWhisperers({ state, empire })
	else held.greatPending = WHISPERERS
}

function validate({ state, empire, accept, replace }: AnswerParams): Answered {
	const pending = state.shroud[empire]!.greatPending
	if (pending === "") return { accepted: false, reason: "no-great-offer" }
	if (accept && pending === WHISPERERS && !MAJORS.some((row) => row.id === replacement({ state, empire, replace }))) return { accepted: false, reason: "unknown-replacement" }
	return { accepted: true }
}

function apply({ state, empire, accept, replace }: AnswerParams): void {
	const pending = state.shroud[empire]!.greatPending
	if (pending === WHISPERERS) {
		if (accept) replaceBy({ state, empire, patron: replacement({ state, empire, replace }) })
		else refuseWhisperers({ state, empire })
	} else if (accept) SHROUD_CYCLE.accept({ state, empire })
	else SHROUD_CYCLE.refuse({ state, empire })
}

function month({ state, empire }: EmpireRef): void {
	roll({ state, empire })
	settle({ state, empire })
}

export const SHROUD_GREAT = { month, validate, apply }
