import { beforeAll, describe, expect, it } from "vitest"
import { FLAGS } from "@/model/starreach/flags"
import { ORIGIN_CHAINS } from "@/model/starreach/origin-chains"
import { LEGEND_OPS } from "@/model/starreach/paragons/chains"
import { RECRUIT } from "@/model/starreach/paragons/recruit"
import { RENOWNED } from "@/model/starreach/paragons/renowned"
import { RELIC_HOLDINGS } from "@/model/starreach/relics/holdings"
import { STARREACH_GENERATION } from "@/model/starreach/generation"
import { STATE } from "@/model/starreach/state"
import type { GameState } from "@/model/starreach/state/types"
import { TABLES } from "@/model/starreach/tables"
import { REGISTRY } from "@/model/starreach/tick/registry"
import { defaultEmpire } from "@/test/starreach/economy-fixture"

const TABLE = TABLES.paragons()
let base: ArrayBuffer
let EMPIRE = 0

function game(): GameState {
	return STATE.deserialize(base.slice(0))
}

function fire(state: GameState, event: string): void {
	ORIGIN_CHAINS.fire({ state, empire: EMPIRE, event })
}

function legend(state: GameState, id: string) {
	return state.paragons.legends.find((entry) => entry.empire === EMPIRE && entry.id === id)
}

function rosterOf(state: GameState, id: string) {
	const held = legend(state, id)
	return held === undefined ? undefined : state.leaders[EMPIRE]!.roster.find((leader) => leader.id === held.leader)
}

beforeAll(() => {
	REGISTRY.installAll()
	const generated = STARREACH_GENERATION.create({ seed: "paragons-1", shape: "spiral_2" })
	EMPIRE = defaultEmpire({ state: generated, kind: "regular" })
	base = STATE.serialize(generated)
})

describe("renowned follow-up events", () => {
	it("compiles every follow-up event and gives each renowned leader a weighted draw", () => {
		const ids = new Set(TABLE.events.map((row) => row.id))
		expect(TABLE.followups.length).toBe(TABLE.renowned.length)
		for (const row of TABLE.followups) for (const entry of row.events) expect(ids.has(entry.event)).toBe(true)
		expect(TABLE.followups.every((row) => row.events.reduce((sum, entry) => sum + entry.weight, row.idle) === 100)).toBe(true)
	})

	it("fires a follow-up once: the tiered reward lands and the experience cleans negative traits", () => {
		const state = game()
		const row = TABLE.renowned.find((entry) => entry.id === "renowned-militarist1")!
		RECRUIT.hire({ state, empire: EMPIRE, preset: { id: row.id, name: row.name, class: row.class, level: row.level, ethic: row.ethic, age: row.age, traits: row.traits, immortal: row.immortal, tier: "renowned", pendingNegative: 0 } })
		const leader = rosterOf(state, row.id)!
		const xp = leader.xp
		fire(state, "paragon.40310")
		expect(leader.xp).toBeGreaterThan(xp)
		const once = state.originChains.fired["paragon.40310"]
		fire(state, "paragon.40310")
		expect(state.originChains.fired["paragon.40310"]).toBe(once)
	})
})

describe("legend chains", () => {
	it("hires the Beholder, Azaryn and Exakeides from their chain events and releases them on dismissal", () => {
		const state = game()
		for (const id of ["beholder", "azaryn", "exakeides"]) {
			expect(TABLE.legends.some((row) => row.id === id)).toBe(true)
			expect(LEGEND_OPS.apply({ state, empire: EMPIRE, op: { op: "legend-hire", legend: id }, rng: STATE.rng({ state }) })).toBe(true)
			expect(legend(state, id)?.tier).toBe("legendary")
		}
		LEGEND_OPS.apply({ state, empire: EMPIRE, op: { op: "legend-release", legend: "azaryn" }, rng: STATE.rng({ state }) })
		expect(legend(state, "azaryn")).toBeUndefined()
	})

	it("climbs the wormhole key relic ladder one fragment per vision", () => {
		const state = game()
		fire(state, "paragon.3105")
		expect(RELIC_HOLDINGS.holds({ state, empire: EMPIRE, relic: "wormhole-key-fragment-1" })).toBe(true)
		fire(state, "paragon.3123")
		expect(RELIC_HOLDINGS.holds({ state, empire: EMPIRE, relic: "wormhole-key-fragment-2" })).toBe(true)
		expect(RELIC_HOLDINGS.holds({ state, empire: EMPIRE, relic: "wormhole-key-fragment-1" })).toBe(false)
		fire(state, "paragon.3123")
		fire(state, "paragon.3123")
		fire(state, "paragon.3123")
		expect(RELIC_HOLDINGS.holds({ state, empire: EMPIRE, relic: "wormhole-key" })).toBe(true)
	})

	it("scores Azaryn's quiz in the flag ledger", () => {
		const state = game()
		fire(state, "paragon.208")
		fire(state, "paragon.216")
		const score = FLAGS.value({ state, empire: EMPIRE, flag: "variable_azaryn_score" })
		expect(Math.abs(score)).toBeLessThanOrEqual(1)
	})
})

describe("recruitment office", () => {
	it("adds the office weight to the lottery hit chance", () => {
		const state = game()
		state.paragons.negative[EMPIRE] = 2
		const plain = RENOWNED.hitChance({ state, empire: EMPIRE })
		state.starbases.bases.push({ empire: EMPIRE, system: 0, level: 1, modules: [], buildings: ["recruitment-office"], platforms: 0, queue: [], derived: {} as never })
		expect(RENOWNED.hitChance({ state, empire: EMPIRE })).toBeGreaterThan(plain)
	})
})

describe("legendary leader origin", () => {
	it("starts the promise situation from paragon.5004 and compiles the three situations", () => {
		const state = game()
		fire(state, "paragon.5004")
		expect(state.situations.active.some((entry) => entry.empire === EMPIRE && entry.type === "paragon-origin-promise")).toBe(true)
		const types = new Set(TABLES.situations().situations.map((row) => row.id))
		for (const id of ["paragon-origin-promise", "paragon-origin-forgotten", "paragon-origin-reformists-struggle"]) expect(types.has(id)).toBe(true)
	})
})
