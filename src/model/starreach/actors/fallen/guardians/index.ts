import { ACTOR_SCHEDULE } from "@/model/starreach/actors/schedule"
import { ACTOR_ROSTER } from "@/model/starreach/actors/roster"
import type { GuardianPick, GuardianRef } from "@/model/starreach/actors/fallen/guardians/types"
import { GALACTIC_FLAGS } from "@/model/starreach/diplomacy/community/flags"
import { FLAGS } from "@/model/starreach/flags"
import { FLEET_POWER } from "@/model/starreach/fleets/power"
import { STATE } from "@/model/starreach/state"
import { TABLES } from "@/model/starreach/tables"

const PICKS: { v: GuardianPick; w: number }[] = [{ v: "one", w: 60 }, { v: "all", w: 15 }, { v: "none", w: 25 }] // common/scripted_effects/fallen_empire_scripted_effects.txt:587-624 random_list
const MIN_POWER = 60000 // :597, :612 fleet_power > 60000
const ETHICS = new Set(["rational", "open"]) // is_fanatic_materialist / is_fanatic_xenophile (the fallen empire ethics of the actors table); fallen_empire_hive_war is not modelled
const FLAG = "guardians_of_the_galaxy"
const TIMED = "timed_guardians_of_the_galaxy"
const TIMED_LONG = "timed_guardians_of_the_galaxy_2"
const TIMED_DAYS = 1800
const TIMED_LONG_DAYS = 3600
const CRISIS = "galactic_crisis_happened" // events/fallen_empire_awakening_events.txt:343
const ENDED = "guardians_of_the_galaxy_happened" // :346, set at :355
const SLEEPERS_RIVAL = "sleepers_awake_rival_waking" // :344
const MEAN_YEARS = 5 // :350
const LONG_TIMER_FACTOR = 0.01 // :352 while timed_guardians_of_the_galaxy_2 is not set
const DORMANT = new Map(TABLES.actors().fallenTypes.map((row) => [row.id, row]))

function candidates({ state }: GuardianRef): number[] {
	return ACTOR_ROSTER.ofKind({ state, kind: "fallen" })
		.filter((record) => !state.wars.eliminated.includes(record.empire) && ETHICS.has(DORMANT.get(record.type)?.ethic ?? "") && FLEET_POWER.ofEmpire({ state, empire: record.empire }) > MIN_POWER)
		.map((record) => record.empire)
}

function flag({ state, empire }: GuardianRef & { empire: number }): void {
	FLAGS.raise({ state, empire, flag: FLAG })
	FLAGS.atLeast({ state, empire, flag: TIMED, amount: state.day + TIMED_DAYS })
	FLAGS.atLeast({ state, empire, flag: TIMED_LONG, amount: state.day + TIMED_LONG_DAYS })
}

function mark({ state }: GuardianRef): void {
	const rng = STATE.rng({ state })
	const pick = rng.weightedChoice(PICKS)!
	const found = candidates({ state })
	if (pick === "none" || found.length === 0) return
	if (pick === "one") flag({ state, empire: rng.choice(found) })
	else for (const empire of found) flag({ state, empire })
}

function open({ state }: GuardianRef): boolean {
	return GALACTIC_FLAGS.has({ state, flag: CRISIS }) && !GALACTIC_FLAGS.has({ state, flag: SLEEPERS_RIVAL }) && !GALACTIC_FLAGS.has({ state, flag: ENDED })
}

function due({ state }: GuardianRef): number[] {
	if (!open({ state })) return []
	const rng = STATE.rng({ state })
	for (const record of ACTOR_ROSTER.ofKind({ state, kind: "fallen" })) {
		const { empire } = record
		if (state.wars.eliminated.includes(empire) || FLAGS.value({ state, empire, flag: FLAG }) <= 0 || FLAGS.value({ state, empire, flag: TIMED }) > state.day) continue
		const factor = FLAGS.value({ state, empire, flag: TIMED_LONG }) > state.day ? 1 : LONG_TIMER_FACTOR
		if (rng.random() >= ACTOR_SCHEDULE.monthlyChance({ meanMonths: MEAN_YEARS * ACTOR_SCHEDULE.MONTHS_PER_YEAR * factor })) continue
		GALACTIC_FLAGS.set({ state, flag: ENDED, days: 0 })
		return [empire]
	}
	return []
}

export const FALLEN_GUARDIANS = { mark, due }
