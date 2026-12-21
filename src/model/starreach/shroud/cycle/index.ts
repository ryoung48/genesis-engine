import { ACTOR_ROSTER } from "@/model/starreach/actors/roster"
import { GALACTIC_FLAGS } from "@/model/starreach/diplomacy/community/flags"
import { EVENT_ROLLS } from "@/model/starreach/events/rolls"
import { FLAGS } from "@/model/starreach/flags"
import type { EmpireRef, RuleParams } from "@/model/starreach/shroud/cycle/types"
import { SHROUD_DELVE } from "@/model/starreach/shroud/delve"
import { SITUATION } from "@/model/starreach/situations"
import { TABLES } from "@/model/starreach/tables"

const TABLE = TABLES.shroud()
const C = TABLE.constants[0]
const PATRON = "end-of-the-cycle"
const TYPE = "end-of-the-cycle"
const YEAR_DAYS = 360
const RECENT_CRISIS_YEARS = 12 // shroud_shadows_scripted_effects.txt:2412 galactic_crisis_recently_fired years = 12
const UNLOCKS = [
	{ flag: "unlock_accord_fractalization", from: C.cycleStage1End },
	{ flag: "unlock_accord_distortion", from: C.cycleStage2End },
	{ flag: "unlock_accord_intensification", from: C.cycleStage3End },
]

function offered({ state, empire }: EmpireRef): void {
	GALACTIC_FLAGS.set({ state, flag: "end_of_the_cycle_rolled", days: 0 })
	state.shroud[empire]!.greatPending = PATRON
	if (ACTOR_ROSTER.runsAi({ state, empire })) accept({ state, empire })
}

function accept({ state, empire }: EmpireRef): void {
	const held = state.shroud[empire]!
	SITUATION.start({ state, type: TYPE, empire, target: -1 })
	held.greatPending = ""
	held.cycle = true
	held.contacts = { [PATRON]: "completed" }
	held.contactProgress = {}
	held.envoys = []
	held.tracks = {}
	held.patron = PATRON
	held.patronDay = state.day
	held.delta[PATRON] = C.maxAttunement - (held.base[PATRON] ?? 0)
	held.preferred = PATRON
	held.cooldownCut -= 1
	for (const flag of ["end_of_the_cycle", "galactic_crisis_happened"]) GALACTIC_FLAGS.set({ state, flag, days: 0 })
	GALACTIC_FLAGS.set({ state, flag: "galactic_crisis_recently_fired", days: RECENT_CRISIS_YEARS * YEAR_DAYS })
	FLAGS.raise({ state, empire, flag: "has_shroud_patron" })
	FLAGS.raise({ state, empire, flag: "covenant_end_of_the_cycle" })
	delete FLAGS.of({ state, empire }).forging_our_own_path
}

function refuse({ state, empire }: EmpireRef): void {
	const held = state.shroud[empire]!
	held.greatPending = ""
	GALACTIC_FLAGS.clear({ state, flag: "end_of_the_cycle_rolled" })
	SHROUD_DELVE.run({ state, empire, ops: TABLE.delve.cycleRefusal, rng: EVENT_ROLLS.rng({ state, key: `shroud-cycle-refusal:${empire}` }) })
}

function progressOf({ state, empire }: EmpireRef): number {
	return state.situations.active.find((entry) => entry.type === TYPE && entry.empire === empire)?.progress ?? 0
}

function updateAccords({ state, empire }: EmpireRef): void {
	const progress = progressOf({ state, empire })
	const ledger = FLAGS.of({ state, empire })
	for (const unlock of UNLOCKS) {
		if (progress >= unlock.from) FLAGS.raise({ state, empire, flag: unlock.flag })
		else delete ledger[unlock.flag]
	}
}

function scriptedRule({ state, empire, name }: RuleParams): boolean {
	if (name !== "update_eotc_accords") return false
	updateAccords({ state, empire })
	return true
}

export const SHROUD_CYCLE = { offered, accept, refuse, scriptedRule }
