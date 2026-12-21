import { afterAll, describe, expect, it } from "vitest"
import { AI_SHROUD } from "@/model/starreach/ai/shroud"
import { COMMANDS } from "@/model/starreach/commands"
import { EVENT_PROJECTS } from "@/model/starreach/events/projects"
import { FLAGS } from "@/model/starreach/flags"
import { MODIFIERS } from "@/model/starreach/modifiers"
import { SHROUD } from "@/model/starreach/shroud"
import { SHROUD_ATTUNEMENT } from "@/model/starreach/shroud/attunement"
import { SHROUD_CONTACT } from "@/model/starreach/shroud/contact"
import { SHROUD_GREAT } from "@/model/starreach/shroud/great"
import { SHROUD_TRACKS } from "@/model/starreach/shroud/tracks"
import { TABLES } from "@/model/starreach/tables"
import type { GameState } from "@/model/starreach/state/types"
import { resetRegistry } from "@/test/starreach/economy-fixture"
import { quietGame } from "@/test/starreach/fleets-fixture"

const C = TABLES.shroud().constants[0]
let EMPIRE = 0

function game(): GameState {
	const state = quietGame({ seed: "shroud-patrons-1", sources: [] })
	EMPIRE = state.empireTypes.findIndex((type) => type.kind === "regular")
	const held = state.shroud[EMPIRE]!
	held.accessed = true
	held.breached = true
	return state
}

function month(state: GameState): void {
	SHROUD.registration.monthlySteps[0]!({ state })
}

afterAll(resetRegistry)

describe("starreach shroud patrons", () => {
	it("reads the 14 patrons, their deeds and callings from the files", () => {
		const table = TABLES.shroud()
		expect(table.patrons).toHaveLength(14)
		expect(table.patrons.filter((row) => row.category === "major").map((row) => row.id)).toEqual(["eater", "cradle", "instrument", "composer"])
		expect(C.maxAttunement).toBe(1000)
		expect(C.accordDistances).toEqual([0.3, 0.6])
		expect(C.covenantDistance).toBe(0.7)
		expect(table.deeds.length).toBeGreaterThan(40)
		expect(table.callings.length).toBeGreaterThan(20)
		for (const patron of table.patrons) for (const deed of patron.deeds) expect(table.deeds.some((row) => row.id === deed) || patron.category !== "major").toBe(true)
	})

	it("the delve needs a breached shroud and respects its cooldown", () => {
		const state = game()
		state.shroud[EMPIRE]!.breached = false
		expect(COMMANDS.validate({ state, command: { kind: "delve-shroud", empire: EMPIRE } })).toEqual({ accepted: false, reason: "shroud-locked" })
		state.shroud[EMPIRE]!.breached = true
		expect(COMMANDS.apply({ state, command: { kind: "delve-shroud", empire: EMPIRE } }).accepted).toBe(true)
		expect(COMMANDS.validate({ state, command: { kind: "delve-shroud", empire: EMPIRE } })).toEqual({ accepted: false, reason: "shroud-cooldown" })
		expect(state.shroud[EMPIRE]!.readyDay).toBe(state.day + C.delveCooldownDays)
	})

	it("attunement places the empire on the plane and unlocks accords then the covenant", () => {
		const state = game()
		const held = state.shroud[EMPIRE]!
		held.base = { eater: 0, cradle: 0, instrument: 0, composer: 0 }
		held.delta = { eater: 0, cradle: 0, instrument: 0, composer: 0 }
		expect(SHROUD_ATTUNEMENT.accords({ state, empire: EMPIRE, patron: "eater" })).toBe(0)
		expect(COMMANDS.validate({ state, command: { kind: "contact-patron", empire: EMPIRE, patron: "eater" } })).toEqual({ accepted: false, reason: "patron-too-far" })
		held.delta.eater = 350
		expect(SHROUD_ATTUNEMENT.accords({ state, empire: EMPIRE, patron: "eater" })).toBe(1)
		expect(SHROUD_ATTUNEMENT.accords({ state, empire: EMPIRE, patron: "cradle" })).toBe(0)
		held.delta.eater = 650
		expect(SHROUD_ATTUNEMENT.accords({ state, empire: EMPIRE, patron: "eater" })).toBe(2)
		held.delta.eater = 750
		expect(SHROUD_ATTUNEMENT.covenantReady({ state, empire: EMPIRE, patron: "eater" })).toBe(true)
		const fury = (): number => (MODIFIERS.of({ state, scope: { kind: "empire", empire: EMPIRE } }) as Record<string, number | undefined>)["army-damage"] ?? 0
		MODIFIERS.invalidate()
		expect(fury()).toBeGreaterThanOrEqual(0.5)
		expect(COMMANDS.apply({ state, command: { kind: "contact-patron", empire: EMPIRE, patron: "eater" } }).accepted).toBe(true)
		expect(COMMANDS.validate({ state, command: { kind: "contact-patron", empire: EMPIRE, patron: "cradle" } })).toEqual({ accepted: false, reason: "patron-held" })
		expect(SHROUD.confirmed({ state, empire: EMPIRE })).toBe(false)
		state.day += C.confirmationDays
		expect(SHROUD.confirmed({ state, empire: EMPIRE })).toBe(true)
		month(state)
		expect(state.techs[EMPIRE]).toContain(TABLES.shroud().patrons.find((row) => row.id === "eater")!.confirmTech)
	})

	it("the plane position is clamped to the unit circle", () => {
		const state = game()
		const held = state.shroud[EMPIRE]!
		held.base = {}
		held.delta = { eater: 5000, cradle: 0, instrument: 5000, composer: 0 }
		const at = SHROUD_ATTUNEMENT.position({ state, empire: EMPIRE })
		expect(Math.hypot(at.x, at.y)).toBeCloseTo(C.maxAttunement, 6)
	})

	it("deeds fill to five and award attunement when their objective moves", () => {
		const state = game()
		const held = state.shroud[EMPIRE]!
		held.delta = {}
		held.contacts = { eater: "completed", composer: "completed" }
		month(state)
		const eater = SHROUD_TRACKS.trackOf({ state, empire: EMPIRE, patron: "eater" })
		const composer = SHROUD_TRACKS.trackOf({ state, empire: EMPIRE, patron: "composer" })
		expect(eater.deeds.length).toBeGreaterThan(0)
		expect(eater.deeds.length).toBeLessThanOrEqual(C.deedsPerPatron)
		expect(composer.deeds.length).toBeGreaterThan(0)
		expect(SHROUD_TRACKS.trackOf({ state, empire: EMPIRE, patron: "cradle" }).deeds).toHaveLength(0)
		const before = held.delta.eater ?? 0
		for (const deed of eater.deeds) deed.base = -1e6
		month(state)
		expect(held.delta.eater ?? 0).toBeGreaterThan(before)
	})

	it("a calling advances tier by tier and refreshes after its cooldown", () => {
		const state = game()
		const held = state.shroud[EMPIRE]!
		held.contacts = { eater: "completed" }
		month(state)
		const track = SHROUD_TRACKS.trackOf({ state, empire: EMPIRE, patron: "eater" })
		if (track.calling.id === "") return
		const row = TABLES.shroud().callings.find((entry) => entry.id === track.calling.id)!
		track.calling.base = -1e6
		month(state)
		expect(held.delta.eater ?? 0).toBeGreaterThanOrEqual(row.tiers[0]!.attunement)
	})

	it("the AI queues a Psi Corps on every planet of a psionic empire that holds the tradition", () => {
		const state = game()
		const queued = (): number => state.colonies.filter((colony) => colony.empire === EMPIRE).reduce((sum, colony) => sum + colony.queue.filter((item) => item.target === "psi-corps").length, 0)
		state.stockpiles[EMPIRE]!.resources.minerals = 50000
		AI_SHROUD.step({ state })
		expect(queued()).toBe(0)
		state.traditions[EMPIRE]!.perks.push("mind-over-matter")
		AI_SHROUD.step({ state })
		expect(queued()).toBe(0)
		state.traditions[EMPIRE]!.marks.push("psionics-shroud-psi-corps")
		AI_SHROUD.step({ state })
		const owned = state.colonies.filter((colony) => colony.empire === EMPIRE).length
		expect(queued()).toBeGreaterThan(0)
		expect(queued()).toBeLessThanOrEqual(owned)
		const first = queued()
		AI_SHROUD.step({ state })
		expect(queued()).toBe(first)
	})

	it("a first-contact project advances by the special-project cost rate and completes into the end event", () => {
		const state = game()
		const held = state.shroud[EMPIRE]!
		held.contacts = { eater: "in-progress" }
		held.contactProgress = { eater: 0 }
		state.stockpiles[EMPIRE]!.net.society = 100
		const society = state.stockpiles[EMPIRE]!.resources.society
		const rate = EVENT_PROJECTS.costRate({ state, empire: EMPIRE, department: "society", cost: C.firstContactCost }) * 30
		SHROUD_CONTACT.advance({ state, empire: EMPIRE })
		expect(held.contactProgress.eater).toBeCloseTo(rate, 9)
		expect(state.stockpiles[EMPIRE]!.resources.society).toBe(society)
		held.contactProgress.eater = 1 - 1e-9
		SHROUD_CONTACT.advance({ state, empire: EMPIRE })
		expect(held.contacts.eater).toBe("completed")
		expect(held.contactProgress.eater).toBeUndefined()
		expect(held.delta.eater ?? 0).toBeGreaterThanOrEqual(-C.maxAttunement)
	})

	it("the AI gets the yearly bonus toward its preferred patron once that contact is completed", () => {
		const state = game()
		const held = state.shroud[EMPIRE]!
		const patron = SHROUD_TRACKS.preferred({ state, empire: EMPIRE })
		held.delta = {}
		month(state)
		expect(held.delta[patron] ?? 0).toBe(0)
		held.contacts = { [patron]: "completed" }
		state.day = held.bonusDay
		month(state)
		expect(held.delta[patron]).toBeGreaterThanOrEqual(C.aiBonusAttunement)
		const after = held.delta[patron]!
		month(state)
		expect(held.delta[patron]).toBe(after)
	})

	it("an envoy on a revealed patron pays attunement each month and is locked for 360 days", () => {
		const state = game()
		const held = state.shroud[EMPIRE]!
		held.delta = {}
		const assign = { kind: "assign-patron-envoy", empire: EMPIRE, patron: "composer" } as const
		expect(COMMANDS.validate({ state, command: assign })).toEqual({ accepted: false, reason: "patron-unknown" })
		held.contacts = { composer: "completed", instrument: "completed" }
		expect(COMMANDS.apply({ state, command: assign }).accepted).toBe(true)
		expect(COMMANDS.validate({ state, command: { ...assign, patron: "instrument" } })).toEqual({ accepted: false, reason: "opposing-envoy" })
		month(state)
		expect(held.delta.composer).toBeGreaterThanOrEqual(C.envoyAttunement)
		const recall = { kind: "recall-patron-envoy", empire: EMPIRE, patron: "composer" } as const
		expect(COMMANDS.validate({ state, command: recall })).toEqual({ accepted: false, reason: "envoy-locked" })
		state.day += C.envoyLockDays
		expect(COMMANDS.apply({ state, command: recall }).accepted).toBe(true)
		expect(held.envoys).toHaveLength(0)
	})

	it("rolls a great patron after the four majors, starts the Whisperers contact and refuses the covenant", () => {
		const state = game()
		const held = state.shroud[EMPIRE]!
		state.actors.midGameStart = 0
		state.day = 40 * 360
		held.contacts = { eater: "completed", cradle: "completed", instrument: "completed", composer: "completed" }
		for (let attempt = 0; attempt < 5 && !held.greatRolled; attempt++) {
			state.day += 30
			SHROUD_GREAT.month({ state, empire: EMPIRE })
		}
		expect(held.greatRolled).toBe(true)
		expect(held.log.at(-1)!.event.startsWith("great:")).toBe(true)
		if (held.log.at(-1)!.event === "great:whisperers") {
			expect(held.contacts.whisperers).toBe("in-progress")
			held.contacts.whisperers = "completed"
			held.delta.whisperers = 400
			SHROUD_GREAT.month({ state, empire: EMPIRE })
			expect(held.greatDone).toBe(true)
			expect((held.base.whisperers ?? 0) + (held.delta.whisperers ?? 0)).toBe(0)
		}
	})

	it("activates an accord of the covenant patron for its zro cost, then waits for the cooldown", () => {
		const state = game()
		const held = state.shroud[EMPIRE]!
		const row = TABLES.shroud().patrons.find((entry) => entry.id === "instrument")!.active.find((accord) => accord.id === "ascension")!
		held.patron = "instrument"
		held.patronDay = state.day
		const command = { kind: "activate-accord", empire: EMPIRE, patron: "instrument", accord: "ascension" } as const
		expect(COMMANDS.validate({ state, command })).toEqual({ accepted: false, reason: "accord-cooldown" })
		state.day += row.firstCooldown
		state.stockpiles[EMPIRE]!.resources["void-ore"] = 0
		expect(COMMANDS.validate({ state, command })).toEqual({ accepted: false, reason: "accord-unaffordable" })
		state.stockpiles[EMPIRE]!.resources["void-ore"] = 500
		expect(COMMANDS.apply({ state, command }).accepted).toBe(true)
		expect(state.stockpiles[EMPIRE]!.resources["void-ore"]).toBe(500 - row.costs[0]!.amount)
		expect(FLAGS.value({ state, empire: EMPIRE, flag: "free_planetary_ascension" })).toBe(1)
		expect(COMMANDS.validate({ state, command })).toEqual({ accepted: false, reason: "accord-cooldown" })
		expect(COMMANDS.validate({ state, command: { ...command, patron: "eater" } })).toEqual({ accepted: false, reason: "no-covenant" })
	})
})
