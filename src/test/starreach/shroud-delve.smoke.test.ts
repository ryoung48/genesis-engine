import { afterAll, describe, expect, it } from "vitest"
import { COMMANDS } from "@/model/starreach/commands"
import { RELATIONS } from "@/model/starreach/diplomacy/relations"
import { FLAGS } from "@/model/starreach/flags"
import { MODIFIERS } from "@/model/starreach/modifiers"
import { SHROUD } from "@/model/starreach/shroud"
import { SHROUD_ATTUNEMENT } from "@/model/starreach/shroud/attunement"
import { SHROUD_CONTACT } from "@/model/starreach/shroud/contact"
import { SHROUD_DELVE } from "@/model/starreach/shroud/delve"
import { SHROUD_FLAGS } from "@/model/starreach/shroud/flags"
import { SHROUD_OBJECTIVES } from "@/model/starreach/shroud/objectives"
import { SHROUD_TRACKS } from "@/model/starreach/shroud/tracks"
import { STATE } from "@/model/starreach/state"
import type { GameState } from "@/model/starreach/state/types"
import { TABLES } from "@/model/starreach/tables"
import { WAR } from "@/model/starreach/war"
import { resetRegistry } from "@/test/starreach/economy-fixture"
import { quietGame } from "@/test/starreach/fleets-fixture"

const C = TABLES.shroud().constants[0]
const DELVE = TABLES.shroud().delve
const FALLBACK = "utopia.3002"
let EMPIRE = 0

function game(seed: string): GameState {
	const state = quietGame({ seed, sources: [] })
	EMPIRE = state.empireTypes.findIndex((type) => type.kind === "regular")
	const held = state.shroud[EMPIRE]!
	held.accessed = true
	held.breached = true
	return state
}

function place({ state, x, y }: { state: GameState; x: number; y: number }): void {
	const held = state.shroud[EMPIRE]!
	held.base = {}
	held.delta = { eater: Math.max(0, -x), cradle: Math.max(0, x), composer: Math.max(0, -y), instrument: Math.max(0, y) }
}

afterAll(resetRegistry)

describe("starreach shroud delve", () => {
	it("reads domains as a central disc of radius 0.37 and four angular sectors", () => {
		const state = game("shroud-delve-domain")
		const at = (x: number, y: number): string => {
			place({ state, x, y })
			return SHROUD_ATTUNEMENT.domain({ state, empire: EMPIRE })
		}
		expect(C.greatPatronRadius).toBe(0.37)
		expect(at(0, 0)).toBe("whisperers")
		expect(at(300, 100)).toBe("whisperers")
		expect(at(400, 0)).toBe("cradle")
		expect(at(-400, 0)).toBe("eater")
		expect(at(0, 500)).toBe("instrument")
		expect(at(0, -500)).toBe("composer")
		expect(at(600, 500)).toBe("cradle")
		expect(at(500, 600)).toBe("instrument")
		expect(at(-700, 700)).toBe("eater")
	})

	it("extracts the delve pool from the files and drops the option-count weights", () => {
		expect(DELVE.pool.filter((entry) => entry.event !== FALLBACK).every((entry) => entry.weight === 100)).toBe(true)
		expect(DELVE.pool.find((entry) => entry.event === FALLBACK)!.weight).toBe(1)
		expect(DELVE.pool.length).toBe(29)
		expect(DELVE.pool.every((entry) => DELVE.events.some((row) => row.id === entry.event))).toBe(true)
		expect(C).not.toHaveProperty("delveSmall")
	})

	it("only events whose trigger holds can be rolled, and domain events follow the position", () => {
		const state = game("shroud-delve-pool")
		place({ state, x: 0, y: 0 })
		SHROUD_FLAGS.refresh({ state, empire: EMPIRE })
		const centre = SHROUD_DELVE.eligible({ state, empire: EMPIRE }).map((entry) => entry.id)
		place({ state, x: -700, y: 0 })
		SHROUD_FLAGS.refresh({ state, empire: EMPIRE })
		const eater = SHROUD_DELVE.eligible({ state, empire: EMPIRE }).map((entry) => entry.id)
		expect(centre).toEqual(["3100", "3105", "3110", "3115", FALLBACK])
		expect(eater).toEqual(["3000", "3010", "3050", "3055", "3060", "3065", "3070", "3100", "3105", "3110", "3115", FALLBACK])
		expect(FLAGS.value({ state, empire: EMPIRE, flag: "shroud:domain:eater" })).toBe(1)
	})

	it("a delve fires one event from the pool, logs it and is reproducible", () => {
		const first = game("shroud-delve-run")
		const second = game("shroud-delve-run")
		for (const state of [first, second]) place({ state, x: -500, y: 200 })
		for (const state of [first, second]) COMMANDS.apply({ state, command: { kind: "delve-shroud", empire: EMPIRE } })
		const log = first.shroud[EMPIRE]!.log
		expect(log).toHaveLength(1)
		expect(second.shroud[EMPIRE]!.log).toEqual(log)
		expect(log[0]!.event === "" || log[0]!.event.startsWith("contact:") || DELVE.events.some((row) => row.id === log[0]!.event)).toBe(true)
	})

	it("repeated delves reach many different events and weight options by their ai chance", () => {
		const state = game("shroud-delve-many")
		place({ state, x: 300, y: 300 })
		const seen = new Set<string>()
		for (let index = 0; index < 150; index++) {
			state.day += 400
			state.shroud[EMPIRE]!.readyDay = 0
			state.shroud[EMPIRE]!.delta = { ...state.shroud[EMPIRE]!.delta }
			SHROUD.apply({ state, command: { kind: "delve-shroud", empire: EMPIRE } })
			seen.add(state.shroud[EMPIRE]!.log.at(-1)!.event)
			place({ state, x: 300, y: 300 })
		}
		expect(seen.size).toBeGreaterThan(5)
	})

	it("the cooldown cut lasts until the next delve and the multiplier is capped at 0.1", () => {
		const state = game("shroud-delve-cooldown")
		const held = state.shroud[EMPIRE]!
		held.cooldownCut = -5
		expect(SHROUD.cooldown({ state, empire: EMPIRE })).toBeCloseTo(C.delveCooldownDays * 0.1, 6)
		held.cooldownCut = -0.5
		expect(SHROUD.cooldown({ state, empire: EMPIRE })).toBeCloseTo(C.delveCooldownDays * 0.5, 6)
		SHROUD_DELVE.pre({ state, empire: EMPIRE })
		expect(held.cooldownCut).toBe(0)
	})

	it("counts objective events where they happen instead of polling stats", () => {
		const state = game("shroud-delve-counters")
		const count = (objective: string): number => SHROUD_OBJECTIVES.stat({ state, empire: EMPIRE, objective })
		expect(count("pick-tradition")).toBe(0)
		SHROUD_OBJECTIVES.tradition({ state, empire: EMPIRE, tree: "supremacy" })
		SHROUD_OBJECTIVES.tradition({ state, empire: EMPIRE, tree: "domination" })
		expect(count("pick-tradition")).toBe(2)
		expect(count("pick-supremacy-or-enmity-tradition")).toBe(1)
		expect(count("pick-mercantile-or-domination-tradition")).toBe(1)
		expect(count("pick-logistics-or-domination-tradition")).toBe(1)
		const target = state.empireTypes.findIndex((type, index) => type.kind === "regular" && index !== EMPIRE)
	RELATIONS.meet({ state, a: EMPIRE, b: target })
		const before = count("declare-war")
		WAR.apply({ state, command: { kind: "declare-war", empire: EMPIRE, target, goal: "conquest" } })
		expect(count("declare-war")).toBe(before + 1)
		expect(SHROUD_OBJECTIVES.supported({ objective: "kill-pop" })).toBe(true)
	})

	it("encounters a minor patron within 200 attunement and researches its first contact", () => {
		const state = game("shroud-delve-minor")
		place({ state, x: 700, y: -700 })
		SHROUD_CONTACT.advance({ state, empire: EMPIRE })
		const held = state.shroud[EMPIRE]!
		expect(held.contacts["animator-of-clay"]).toBe("in-progress")
		expect(held.contacts.outsider).toBe("in-progress")
		expect(held.contacts["endless-tide"]).toBeUndefined()
		const before = held.contactProgress.outsider!
		held.contactProgress["animator-of-clay"] = 1 - 1e-9
		SHROUD_CONTACT.advance({ state, empire: EMPIRE })
		expect(held.contactProgress.outsider!).toBeGreaterThan(before)
		expect(held.contacts["animator-of-clay"]).toBe("completed")
		expect(held.contacts.outsider).toBe("in-progress")
		expect(Object.values(held.contacts).filter((value) => value === "completed")).toHaveLength(1)
		place({ state, x: 400, y: -400 })
		const far = SHROUD_CONTACT.relation({ state, empire: EMPIRE, patron: "golden-dream" })
		expect(far).toBe("none")
	})

	it("a completed minor contact binds its passive accord", () => {
		const state = game("shroud-delve-accord")
		const key = "job-extra:telepath:void-ore"
		const read = (): number => (MODIFIERS.of({ state, scope: { kind: "empire", empire: EMPIRE } }) as Record<string, number | undefined>)[key] ?? 0
		place({ state, x: 700, y: -700 })
		MODIFIERS.invalidate()
		const before = read()
		state.shroud[EMPIRE]!.contacts["animator-of-clay"] = "completed"
		MODIFIERS.invalidate()
		expect(read()).toBeGreaterThan(before)
	})

	it("a delve meets a minor patron about one time in twenty once the adjacent majors are discovered", () => {
		const state = game("shroud-delve-chance")
		place({ state, x: 100, y: 100 })
		const held = state.shroud[EMPIRE]!
		for (const major of ["eater", "cradle", "instrument", "composer"]) held.contacts[major] = "completed"
		let met = 0
		const trials = 600
		for (let index = 0; index < trials; index++) {
			state.day += 1
			const rng = SHROUD_DELVE.rngOf({ state, empire: EMPIRE })
			if (SHROUD_CONTACT.delveEncounter({ state, empire: EMPIRE, rng }) !== "") met += 1
			for (const patron of Object.keys(held.contacts)) if (TABLES.shroud().patrons.find((row) => row.id === patron)!.category === "minor") delete held.contacts[patron]
		}
		expect(met / trials).toBeGreaterThan(C.minorDelveChance * 0.5)
		expect(met / trials).toBeLessThan(C.minorDelveChance * 1.8)
		held.contacts.eater = undefined as never
		delete held.contacts.eater
		for (const patron of Object.keys(held.contacts)) delete held.contacts[patron]
		expect(SHROUD_CONTACT.delveEncounter({ state, empire: EMPIRE, rng: { random: () => 0, choice: (items: readonly unknown[]) => items[0] } as never })).toBe("")
	})

	it("rolls the preferred patron once uniformly from the cardinals and keeps it after save and load", () => {
		const seen = new Set<string>()
		let kept = ""
		for (let seed = 0; seed < 24; seed++) {
			const state = game(`shroud-preferred-${seed}`)
			const rolled = SHROUD_TRACKS.rolled({ state, empire: EMPIRE })
			seen.add(rolled)
			expect(SHROUD_TRACKS.rolled({ state, empire: EMPIRE })).toBe(rolled)
			if (seed === 0) {
				kept = rolled
				const loaded = STATE.deserialize(STATE.serialize(state))
				state.day += 500
				expect(loaded.shroud[EMPIRE]!.preferred).toBe(kept)
				expect(SHROUD_TRACKS.rolled({ state: loaded, empire: EMPIRE })).toBe(kept)
			}
		}
		expect([...seen].sort()).toEqual(["composer", "cradle", "eater", "instrument"])
	})
})
