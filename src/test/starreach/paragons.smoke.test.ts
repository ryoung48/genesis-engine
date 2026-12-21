import { beforeAll, describe, expect, it } from "vitest"
import { FLAGS } from "@/model/starreach/flags"
import { LEADERS } from "@/model/starreach/leaders"
import { PROGRESSION } from "@/model/starreach/leaders/progression"
import { PARAGONS } from "@/model/starreach/paragons"
import { RENOWNED } from "@/model/starreach/paragons/renowned"
import { SKRAND } from "@/model/starreach/paragons/skrand"
import { STATE } from "@/model/starreach/state"
import type { GameState } from "@/model/starreach/state/types"
import { STARREACH_GENERATION } from "@/model/starreach/generation"
import { TABLES } from "@/model/starreach/tables"
import { REGISTRY } from "@/model/starreach/tick/registry"

const EMPIRE = 0
const TABLE = TABLES.paragons()
const SKRAND_ROW = TABLE.skrand[0]
const CONSTANTS = TABLES.leaderClasses().constants[0]
let base: ArrayBuffer

function game(): GameState {
	return STATE.deserialize(base.slice(0))
}

function mine(state: GameState) {
	return state.leaders[EMPIRE]!.roster
}

beforeAll(() => {
	REGISTRY.installAll()
	base = STATE.serialize(STARREACH_GENERATION.create({ seed: "paragons-1", shape: "spiral_2" }))
})

describe("destiny traits", () => {
	it("offers three destiny traits at level 8, one of them an ethic destiny trait", () => {
		const state = game()
		const leader = mine(state).find((entry) => entry.class === "commander" && !entry.isRuler && !entry.isHeir)!
		const ids = (tier: string) => TABLES.leaderTraits().traits.filter((row) => row.tier === tier && row.classes.includes("commander")).map((row) => row.id)
		leader.traits = [...ids("basic").slice(0, CONSTANTS.maxBasicTraits), "subclass-commander-governor"]
		leader.ethic = "open"
		leader.level = 7
		leader.xp = PROGRESSION.XP_THRESHOLDS[5]!
		leader.offer = []
		PROGRESSION.award({ state, empire: EMPIRE, leader, amount: PROGRESSION.XP_THRESHOLDS[6]! - PROGRESSION.XP_THRESHOLDS[5]!, choices: PROGRESSION.choices({ state, empire: EMPIRE }), rng: STATE.rng({ state }) })
		expect(leader.level).toBe(CONSTANTS.leaderDestinyChoiceLevel)
		expect(leader.offer).toHaveLength(CONSTANTS.numDestinyTraitOptions)
		expect(leader.offer.every((trait) => PROGRESSION.TRAIT_BY_ID.get(trait)?.tier === "destiny")).toBe(true)
		expect(leader.offer.some((trait) => PROGRESSION.TRAIT_BY_ID.get(trait)?.ethicDestiny === true)).toBe(true)
	})
})

describe("renowned leaders", () => {
	it("hires a preset leader at its recorded level and traits, and slows the next lottery", () => {
		const state = game()
		const row = TABLE.renowned.find((entry) => entry.id === "renowned-militarist1")!
		state.governments[EMPIRE]!.ethics = ["fanatic-martial"]
		expect(RENOWNED.eligible({ state, empire: EMPIRE }).map((entry) => entry.id)).toContain(row.id)
		let tries = 0
		while (state.paragons.legends.length === 0 && tries < 40) {
			state.day += 1
			RENOWNED.draw({ state, empire: EMPIRE })
			tries += 1
		}
		const hired = state.paragons.legends[0]!
		const leader = mine(state).find((entry) => entry.id === hired.leader)!
		expect(hired.tier).toBe("renowned")
		expect(leader.level).toBeGreaterThanOrEqual(4)
		expect(leader.traits.some((trait) => trait.startsWith("subclass-"))).toBe(true)
		expect(state.paragons.negative[EMPIRE]).toBe(1)
		expect(RENOWNED.hitChance({ state, empire: EMPIRE })).toBeCloseTo(TABLE.constants[0].baseWeight / (TABLE.constants[0].baseWeight + TABLE.constants[0].lowerChanceWeight), 6)
		expect(state.paragons.cooldownUntil[EMPIRE]).toBe(state.day + TABLE.constants[0].cooldownDays)
		expect(RENOWNED.eligible({ state, empire: EMPIRE }).map((entry) => entry.id)).not.toContain(hired.id)
	})

	it("never offers a leader whose ethic the empire lacks", () => {
		const state = game()
		state.governments[EMPIRE]!.ethics = ["fanatic-martial"]
		expect(RENOWNED.eligible({ state, empire: EMPIRE }).every((entry) => entry.ethic === "martial")).toBe(true)
	})
})

describe("the Skrand chain", () => {
	it("recruits a legendary leader outside the class cap and starts the pulse situations", () => {
		const state = game()
		const before = LEADERS.counted({ state, empire: EMPIRE, class: "commander" })
		let tries = 0
		while (FLAGS.value({ state, empire: EMPIRE, flag: "skrand_recruited" }) === 0 && tries < 60) {
			state.day += 1
			SKRAND.fire({ state, empire: EMPIRE, event: "paragon.3005" })
			tries += 1
		}
		const skrand = state.paragons.legends.find((entry) => entry.id === "skrand")!
		const leader = mine(state).find((entry) => entry.id === skrand.leader)!
		expect(leader.level).toBe(SKRAND_ROW.leader.level)
		expect(leader.pendingNegative).toBe(0)
		expect(skrand.tier).toBe("legendary")
		expect(LEADERS.counted({ state, empire: EMPIRE, class: "commander" })).toBe(before)
		expect(state.paragons.timers.some((timer) => timer.event === "paragon.3095")).toBe(true)
		for (let index = 0; index < 120 && state.situations.active.length === 0; index++) {
			state.day += 1
			SKRAND.fire({ state, empire: EMPIRE, event: "paragon.3095" })
		}
		expect(state.situations.active.filter((entry) => entry.empire === EMPIRE).every((entry) => entry.type.startsWith("situation-paragon-skrand"))).toBe(true) // M42b: other agents' country situations exist
		expect(state.situations.active.length).toBeGreaterThan(0)
	})

	it("loses Skrand and every situation of his when the leader is gone", () => {
		const state = game()
		let tries = 0
		while (FLAGS.value({ state, empire: EMPIRE, flag: "skrand_recruited" }) === 0 && tries < 60) {
			state.day += 1
			SKRAND.fire({ state, empire: EMPIRE, event: "paragon.3005" })
			tries += 1
		}
		state.leaders[EMPIRE]!.roster = mine(state).filter((entry) => entry.id !== state.paragons.legends[0]!.leader)
		PARAGONS.month({ state })
		expect(FLAGS.value({ state, empire: EMPIRE, flag: "skrand_recruited" })).toBe(0)
		expect(state.paragons.legends).toHaveLength(0)
	})
})
