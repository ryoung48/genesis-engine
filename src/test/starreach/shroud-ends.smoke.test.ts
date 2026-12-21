import { afterAll, describe, expect, it } from "vitest"
import { COMMANDS } from "@/model/starreach/commands"
import { GALACTIC_FLAGS } from "@/model/starreach/diplomacy/community/flags"
import { FLAGS } from "@/model/starreach/flags"
import { MODIFIERS } from "@/model/starreach/modifiers"
import { SHROUD } from "@/model/starreach/shroud"
import { SHROUD_ATTUNEMENT } from "@/model/starreach/shroud/attunement"
import { SHROUD_CONTACT } from "@/model/starreach/shroud/contact"
import { SHROUD_CYCLE } from "@/model/starreach/shroud/cycle"
import { SHROUD_GREAT } from "@/model/starreach/shroud/great"
import { TABLES } from "@/model/starreach/tables"
import type { GameState } from "@/model/starreach/state/types"
import { resetRegistry } from "@/test/starreach/economy-fixture"
import { quietGame } from "@/test/starreach/fleets-fixture"

const TABLE = TABLES.shroud()
const C = TABLE.constants[0]
let EMPIRE = 0

function game(): GameState {
	const state = quietGame({ seed: "shroud-ends-1", sources: [] })
	EMPIRE = state.empireTypes.findIndex((type) => type.kind === "regular")
	const held = state.shroud[EMPIRE]!
	held.accessed = true
	held.breached = true
	return state
}

function month(state: GameState): void {
	SHROUD.registration.monthlySteps[0]!({ state })
}

function stat(state: GameState, key: string): number {
	return (MODIFIERS.of({ state, scope: { kind: "empire", empire: EMPIRE } }) as Record<string, number | undefined>)[key] ?? 0
}

afterAll(resetRegistry)

describe("starreach shroud patron end events", () => {
	it("extracts the four minor end events with their zro reward and the Animator flag", () => {
		expect(Object.keys(TABLE.delve.minorEnd).sort()).toEqual(["animator-of-clay", "black-river", "hollow-point", "outsider"])
		for (const ops of Object.values(TABLE.delve.minorEnd)) expect(JSON.stringify(ops)).toContain('"resource":"void-ore","mult":6,"min":100,"max":1000')
		expect(JSON.stringify(TABLE.delve.minorEnd["animator-of-clay"])).toContain("has_met_animator_of_clay")
		expect(TABLE.delve.brokenCovenant).toHaveLength(1)
	})

	it("a completed minor contact pays its reward once and sets the flag; a patron without an end effect only completes", () => {
		const state = game()
		const held = state.shroud[EMPIRE]!
		state.stockpiles[EMPIRE]!.net.society = 100
		held.contacts = { "animator-of-clay": "in-progress", "endless-tide": "in-progress" }
		held.contactProgress = { "animator-of-clay": 1, "endless-tide": 1 }
		const before = state.stockpiles[EMPIRE]!.resources["void-ore"]
		month(state)
		expect(held.contacts["animator-of-clay"]).toBe("completed")
		expect(held.contacts["endless-tide"]).toBe("completed")
		expect(state.stockpiles[EMPIRE]!.resources["void-ore"]! - before!).toBeGreaterThanOrEqual(100)
		expect(FLAGS.value({ state, empire: EMPIRE, flag: "has_met_animator_of_clay" })).toBe(1)
		const after = state.stockpiles[EMPIRE]!.resources["void-ore"]!
		month(state)
		expect(state.stockpiles[EMPIRE]!.resources["void-ore"]).toBe(after)
	})
})

describe("starreach shroud Whisperers replacement", () => {
	it("the AI refuses; a pending offer accepted with a covenant replaces that patron and breaks the covenant", () => {
		const state = game()
		const held = state.shroud[EMPIRE]!
		held.base = {}
		held.delta = { eater: 100 }
		held.patron = "eater"
		held.contacts = { whisperers: "completed" }
		held.greatPending = "whisperers"
		const answer = { kind: "answer-great-patron", empire: EMPIRE, accept: true, replace: "" } as const
		const stability = stat(state, "stability")
		expect(COMMANDS.apply({ state, command: answer }).accepted).toBe(true)
		expect(held.replaced).toBe("eater")
		expect(held.patron).toBe("")
		expect(held.greatPending).toBe("")
		expect(FLAGS.value({ state, empire: EMPIRE, flag: "broke_covenant" })).toBe(1)
		expect(FLAGS.value({ state, empire: EMPIRE, flag: "eater_betrayal" })).toBe(1)
		MODIFIERS.invalidate()
		expect(stat(state, "stability")).toBeLessThan(stability)
		expect(stat(state, "stability")).toBeLessThanOrEqual(-10)
		expect(SHROUD_ATTUNEMENT.value({ state, empire: EMPIRE, patron: "eater" })).toBe(C.replaceAttunement)
		expect(SHROUD_ATTUNEMENT.progress({ state, empire: EMPIRE, patron: "eater" })).toBe(0)
		expect(SHROUD_ATTUNEMENT.progress({ state, empire: EMPIRE, patron: "whisperers" })).toBe(C.replaceAttunement)
		expect(SHROUD_ATTUNEMENT.accords({ state, empire: EMPIRE, patron: "whisperers" })).toBe(1)
		expect(COMMANDS.validate({ state, command: answer })).toEqual({ accepted: false, reason: "no-great-offer" })
		held.delta.whisperers = 0.75 * C.maxAttunement
		expect(COMMANDS.apply({ state, command: { kind: "contact-patron", empire: EMPIRE, patron: "whisperers" } }).accepted).toBe(true)
		expect(held.patron).toBe("whisperers")
	})

	it("without a covenant the empire chooses the major to replace, and can refuse", () => {
		const state = game()
		const held = state.shroud[EMPIRE]!
		held.greatPending = "whisperers"
		expect(COMMANDS.validate({ state, command: { kind: "answer-great-patron", empire: EMPIRE, accept: true, replace: "" } })).toEqual({ accepted: false, reason: "unknown-replacement" })
		expect(COMMANDS.validate({ state, command: { kind: "answer-great-patron", empire: EMPIRE, accept: true, replace: "whisperers" } })).toEqual({ accepted: false, reason: "unknown-replacement" })
		expect(COMMANDS.apply({ state, command: { kind: "answer-great-patron", empire: EMPIRE, accept: true, replace: "cradle" } }).accepted).toBe(true)
		expect(held.replaced).toBe("cradle")
		expect(FLAGS.value({ state, empire: EMPIRE, flag: "broke_covenant" })).toBe(0)
		const other = game()
		other.shroud[EMPIRE]!.greatPending = "whisperers"
		const physics = other.stockpiles[EMPIRE]!.resources.physics
		expect(COMMANDS.apply({ state: other, command: { kind: "answer-great-patron", empire: EMPIRE, accept: false, replace: "" } }).accepted).toBe(true)
		expect(other.shroud[EMPIRE]!.replaced).toBe("")
		expect(other.stockpiles[EMPIRE]!.resources.physics).toBeGreaterThan(physics)
	})
})

describe("starreach shroud End of the Cycle", () => {
	function accepted(): GameState {
		const state = game()
		const held = state.shroud[EMPIRE]!
		held.patron = "eater"
		held.contacts = { eater: "completed", cradle: "completed", animator: "completed" }
		SHROUD_CYCLE.offered({ state, empire: EMPIRE })
		return state
	}

	it("the AI always accepts: patrons removed, covenant and situation begin, global flags set", () => {
		const state = accepted()
		const held = state.shroud[EMPIRE]!
		expect(held.cycle).toBe(true)
		expect(held.patron).toBe("end-of-the-cycle")
		expect(held.contacts).toEqual({ "end-of-the-cycle": "completed" })
		expect(SHROUD_ATTUNEMENT.value({ state, empire: EMPIRE, patron: "end-of-the-cycle" })).toBe(C.maxAttunement)
		expect(held.delta["end-of-the-cycle"]).toBe(C.maxAttunement)
		expect(held.cooldownCut).toBe(-1)
		expect(state.situations.active.some((entry) => entry.type === "end-of-the-cycle" && entry.empire === EMPIRE)).toBe(true)
		for (const flag of ["end_of_the_cycle", "end_of_the_cycle_rolled", "galactic_crisis_happened", "galactic_crisis_recently_fired"]) expect(GALACTIC_FLAGS.has({ state, flag })).toBe(true)
		expect(FLAGS.value({ state, empire: EMPIRE, flag: "covenant_end_of_the_cycle" })).toBe(1)
		expect(SHROUD_CONTACT.delveEncounter({ state, empire: EMPIRE, rng: { random: () => 0, choice: <T>(items: T[]) => items[0]! } as never })).toBe("")
		MODIFIERS.invalidate()
		const covenant = TABLE.patrons.find((row) => row.id === "end-of-the-cycle")!.covenant[0]!.modifiers
		expect(covenant.length).toBeGreaterThan(0)
		for (const entry of covenant) expect(stat(state, entry.key)).toBeGreaterThanOrEqual(entry.value)
	})

	it("the situation unlocks the accords by progress and the creation accord is open from the start", () => {
		const state = accepted()
		const situation = state.situations.active.find((entry) => entry.type === "end-of-the-cycle")!
		const flag = (name: string): number => FLAGS.value({ state, empire: EMPIRE, flag: name })
		expect(flag("unlock_accord_creation")).toBe(1)
		situation.progress = C.cycleStage1End
		expect(SHROUD.scriptedRule({ state, empire: EMPIRE, name: "update_eotc_accords" })).toBe(true)
		expect(flag("unlock_accord_fractalization")).toBe(1)
		expect(flag("unlock_accord_distortion")).toBe(0)
		situation.progress = C.cycleStage3End
		SHROUD.scriptedRule({ state, empire: EMPIRE, name: "update_eotc_accords" })
		expect([flag("unlock_accord_distortion"), flag("unlock_accord_intensification")]).toEqual([1, 1])
		situation.progress = 0
		SHROUD.scriptedRule({ state, empire: EMPIRE, name: "update_eotc_accords" })
		expect(flag("unlock_accord_fractalization")).toBe(0)
		expect(SHROUD.scriptedRule({ state, empire: EMPIRE, name: "other" })).toBe(false)
	})

	it("a refusal clears the rolled flag, pays the tier 5 reward and resets the attunement", () => {
		const state = game()
		const held = state.shroud[EMPIRE]!
		GALACTIC_FLAGS.set({ state, flag: "end_of_the_cycle_rolled", days: 0 })
		held.greatPending = "end-of-the-cycle"
		const society = state.stockpiles[EMPIRE]!.resources.society
		expect(COMMANDS.apply({ state, command: { kind: "answer-great-patron", empire: EMPIRE, accept: false, replace: "" } }).accepted).toBe(true)
		expect(GALACTIC_FLAGS.has({ state, flag: "end_of_the_cycle_rolled" })).toBe(false)
		expect(state.stockpiles[EMPIRE]!.resources.society).toBeGreaterThan(society)
		expect(held.cycle).toBe(false)
	})

	it("the roll offers the Cycle only while the global flags and endbringers allow it", () => {
		const state = game()
		state.actors.midGameStart = 0
		state.day = 40 * 360
		const held = state.shroud[EMPIRE]!
		GALACTIC_FLAGS.set({ state, flag: "no_end_of_cycle", days: 0 })
		for (let attempt = 0; attempt < 300; attempt++) {
			held.greatRolled = false
			held.log = []
			held.contacts = { eater: "completed", cradle: "completed", instrument: "completed", composer: "completed" }
			state.day += 1
			SHROUD_GREAT.month({ state, empire: EMPIRE })
			expect(held.log.at(-1)?.event).not.toBe("great:end-of-the-cycle")
		}
		GALACTIC_FLAGS.clear({ state, flag: "no_end_of_cycle" })
		for (let attempt = 0; attempt < 600 && !held.cycle; attempt++) {
			held.greatRolled = false
			held.log = []
			held.contacts = { eater: "completed", cradle: "completed", instrument: "completed", composer: "completed" }
			state.day += 1
			SHROUD_GREAT.month({ state, empire: EMPIRE })
		}
		expect(held.cycle).toBe(true)
	})
})
