import { beforeAll, describe, expect, it } from "vitest"
import { CRISIS_PATH } from "@/model/starreach/crisis-paths"
import { OBJECTIVES } from "@/model/starreach/crisis-paths/objectives"
import type { PathRecord } from "@/model/starreach/crisis-paths/types"
import { RELATIONS } from "@/model/starreach/diplomacy/relations"
import { OPINION } from "@/model/starreach/diplomacy/relations/opinion"
import { FLAGS } from "@/model/starreach/flags"
import { STARREACH_GENERATION } from "@/model/starreach/generation"
import { MEGASTRUCTURES } from "@/model/starreach/megastructures"
import { MEGASTRUCTURE_CRUCIBLES } from "@/model/starreach/megastructures/crucibles"
import { MODIFIERS } from "@/model/starreach/modifiers"
import { SITUATION } from "@/model/starreach/situations"
import type { GameState } from "@/model/starreach/state/types"
import { TABLES } from "@/model/starreach/tables"
import { REGISTRY } from "@/model/starreach/tick/registry"
import { defaultEmpire } from "./economy-fixture"

const PERK = "galactic-hyperthermia"
const MONTH = 30
const PATHS = TABLES.crisisPaths()
const STAGES = new Map(TABLES.megastructures().megastructureStages.map((row) => [row.id, row]))
let base: GameState
let empire = -1

function clone(state: GameState): GameState {
	return structuredClone(state)
}

function month(state: GameState): void {
	state.day += MONTH
	CRISIS_PATH.month({ state })
}

function holder({ flags }: { flags: string[] }): { state: GameState; record: PathRecord } {
	const state = clone(base)
	state.traditions[empire]!.perks.push(PERK)
	for (const flag of flags) FLAGS.raise({ state, empire, flag })
	month(state)
	return { state, record: CRISIS_PATH.recordOf({ state, empire })! }
}

function reach({ state, record, level }: { state: GameState; record: PathRecord; level: number }): void {
	while (record.level < level) {
		FLAGS.raise({ state, empire, flag: `Hyperthermia_Lv${record.level + 1}_unlocked` })
		if (record.level + 1 === 4) FLAGS.raise({ state, empire, flag: "Hyperthermia_Lv4_project" })
		record.levelDay = -1e6
		month(state)
	}
}

beforeAll(() => {
	REGISTRY.installAll()
	base = STARREACH_GENERATION.create({ seed: "m43c-a", shape: "spiral_2", eras: { midGameStart: 3, endGameStart: 60 } })
	empire = defaultEmpire({ state: base, kind: "regular" })
}, 240_000)

describe("hyperthermia tables", () => {
	it("extracts the crucible stages with their 4.6.2 build times and entropy crystal costs", () => {
		const rows = [0, 1, 2, 3, 4, 5].map((level) => STAGES.get(`galactic-crucible-${level}`)!)
		expect(rows.map((row) => row.buildDays)).toEqual([720, 3600, 3600, 3600, 3600, 3600])
		expect(rows.map((row) => row.cost["entropy-crystals"])).toEqual([500, 5000, 7500, 12500, 15000, 15000])
		expect(rows[0]!.cost.alloys).toBe(2500)
		expect(rows[5]!.produces).toEqual({ alloys: 350 })
		expect(rows.map((row) => row.onComplete)).toEqual(Array(6).fill("crucible"))
	})

	it("extracts the four crucible overclock modes with upkeep and modifiers", () => {
		const modes = TABLES.megastructures().overclocks.filter((row) => row.stage === "galactic-crucible-1")
		expect(modes.map((row) => [row.id.split("-").pop(), row.produces, row.upkeep])).toEqual([
			["default", { "entropy-crystals": 5 }, { alloys: 10 }],
			["eco", { "entropy-crystals": 50 }, { alloys: 45 }],
			["high", {}, { "entropy-crystals": 50 }],
			["war", {}, { energy: 35 }],
		])
		expect(modes.find((row) => row.id.endsWith("high"))!.modifiers).toEqual([{ key: "conduit-spawnrate", value: -20 }])
	})

	it("applies the objective multipliers and keeps the five level rows with their flag gates", () => {
		const objective = (id: string) => PATHS.objectives.find((row) => row.id === id)!
		expect(objective("crisobj-own-red-stars")).toMatchObject({ base: 2000, mult: 0.5, minimum: 3, divideSystems: true })
		expect(objective("crisobj-create-red-stars")).toMatchObject({ base: 10000, mult: 3 })
		expect(PATHS.levels.filter((row) => row.path === "hyperthermia").map((row) => row.flags)).toEqual([["Hyperthermia_Lv1_unlocked"], ["Hyperthermia_Lv2_unlocked"], ["Hyperthermia_Lv3_unlocked"], ["Hyperthermia_Lv4_unlocked", "Hyperthermia_Lv4_project"], ["Hyperthermia_Lv5_unlocked"]])
		const state = clone(base)
		expect(OBJECTIVES.reward({ state, id: "crisobj-create-red-stars" })).toBe(Math.round((10000 / state.galaxy.systemCount) * 3))
	})

	it("lists the perk with the infernal gate and the crisis war goal", () => {
		const perk = TABLES.traditions().perks.find((row) => row.id === PERK)!
		expect(perk.weight.base).toBe(7.5)
		expect(perk.weight.modifiers).toContainEqual({ factor: 0, when: { op: "has-flag", value: "hyperthermia_perk_held_elsewhere" } })
		expect(perk.weight.modifiers).toContainEqual({ factor: 0, when: { op: "not", arg: { op: "species-class", value: "infernal" } } })
		expect(TABLES.war().warGoals.find((row) => row.id === "declared-crisis")).toMatchObject({ totalWar: true })
	})
})

describe("hyperthermia path", () => {
	it("opens level one at once when the red giant discovery flag is held and flags the other empires", () => {
		const { state, record } = holder({ flags: ["red_giant_discovered_crystallized_entropy", "Hyperthermia_Lv1_unlocked"] })
		expect(record.path).toBe("hyperthermia")
		expect(record.level).toBe(1)
		expect(FLAGS.value({ state, empire, flag: "crisis_level:crisis_hyperthermia_level_1" })).toBe(1)
		expect(FLAGS.value({ state, empire, flag: "menace_perk:menp_hyperthermia_harnessing" })).toBe(1)
		const other = state.galaxy.homes.findIndex((_, index) => index !== empire)
		expect(FLAGS.value({ state, empire: other, flag: "hyperthermia_perk_held_elsewhere" })).toBe(1)
	})

	it("starts the entropy project instead when the discovery flag is missing and waits for Hyperthermia_Lv1_unlocked", () => {
		const { state, record } = holder({ flags: [] })
		expect(record.level).toBe(0)
		expect(state.events.chains.some((chain) => chain.empire === empire && chain.template === "inf-crisis-entropy")).toBe(true)
		FLAGS.raise({ state, empire, flag: "Hyperthermia_Lv1_unlocked" })
		month(state)
		expect(record.level).toBe(1)
	})

	it("banks objective rewards as entropy crystals", () => {
		const { state, record } = holder({ flags: ["Hyperthermia_Lv1_unlocked"] })
		const before = state.stockpiles[empire]!.resources["entropy-crystals"]
		OBJECTIVES.complete({ state, record, id: "crisobj-create-volcanics", times: 2 })
		expect(state.stockpiles[empire]!.resources["entropy-crystals"] - before).toBe(700)
		expect(record.earned).toBeGreaterThanOrEqual(700)
	})

	it("unlocks the crucible at level one and lets each finished stage open the next level", () => {
		const { state, record } = holder({ flags: ["Hyperthermia_Lv1_unlocked"] })
		const entry = STAGES.get("galactic-crucible-0")!
		expect(MEGASTRUCTURES.unlocked({ state, empire, stage: entry })).toBe(true)
		const site = { id: 0, empire, family: "galactic-crucible", stage: "galactic-crucible-1", target: "", system: state.galaxy.homes[empire]!, body: -1, ship: -1, remaining: 0 }
		MEGASTRUCTURE_CRUCIBLES.complete({ state, site })
		expect(FLAGS.value({ state, empire, flag: "Hyperthermia_Lv2_unlocked" })).toBe(1)
		record.levelDay = -1e6
		month(state)
		expect(record.level).toBe(2)
		const stage = STAGES.get("galactic-crucible-2")!
		expect(MEGASTRUCTURES.unlocked({ state, empire, stage })).toBe(true)
	})

	it("pays the overclock modes from the stage's upkeep and applies their modifiers", () => {
		const { state } = holder({ flags: ["Hyperthermia_Lv1_unlocked"] })
		const site = { id: 0, empire, family: "galactic-crucible", stage: "galactic-crucible-1", target: "", system: state.galaxy.homes[empire]!, body: -1, ship: -1, remaining: 0 }
		state.megastructures.sites.push(site)
		for (const [mode, produced, upkeep] of [["eco", 50, "alloys"], ["high", 0, "entropy-crystals"]] as const) {
			state.megastructures.overclocks = [{ site: 0, mode: `galactic-crucible-1-${mode}` }]
			const income = MEGASTRUCTURES.income({ state, empire })
			expect(income["entropy-crystals"]).toBe(upkeep === "entropy-crystals" ? -50 : produced)
			expect(income[upkeep]).toBe(upkeep === "alloys" ? -45 : -50)
		}
		MODIFIERS.invalidate()
		expect(MODIFIERS.of({ state, scope: { kind: "empire", empire } })["conduit-spawnrate"]).toBe(-20)
	})

	it("holds levels four and five behind the global ongoing and happened flags", () => {
		const { state, record } = holder({ flags: ["Hyperthermia_Lv1_unlocked"] })
		reach({ state, record, level: 3 })
		expect(record.level).toBe(3)
		const other = clone(state)
		const rival = other.galaxy.homes.findIndex((_, index) => index !== empire)
		FLAGS.raise({ state: other, empire: rival, flag: "Hyperthermia_ongoing" })
		FLAGS.raise({ state: other, empire, flag: "Hyperthermia_Lv4_unlocked" })
		FLAGS.raise({ state: other, empire, flag: "Hyperthermia_Lv4_project" })
		const held = CRISIS_PATH.recordOf({ state: other, empire })!
		held.levelDay = -1e6
		month(other)
		expect(held.level).toBe(3)
	})

	it("starts the timer at level five, runs the crisis war and the main situation, and turns the opinion of others", () => {
		const { state, record } = holder({ flags: ["Hyperthermia_Lv1_unlocked"] })
		reach({ state, record, level: 5 })
		expect(record.level).toBe(5)
		expect(FLAGS.value({ state, empire, flag: "Hyperthermia_ongoing" })).toBe(1)
		const timer = state.situations.active.find((entry) => entry.type === "situation-galactic-hyperthermia-timer" && entry.empire === empire)!
		expect(timer).toBeDefined()
		const rival = state.galaxy.homes.findIndex((_, index) => index !== empire)
		RELATIONS.meet({ state, a: rival, b: empire })
		month(state)
		expect(OPINION.valueOf({ state, holder: rival, target: empire, modifier: "hyperthermia-empire" })).toBeLessThan(0)
		FLAGS.raise({ state, empire: rival, flag: "anti_hyperthermia_coalition" })
		timer.progress = SITUATION.completeAt({ row: SITUATION.row({ type: timer.type }) }) - 1
		SITUATION.month({ state })
		month(state)
		const main = state.situations.active.filter((entry) => entry.type === "situation-galactic-hyperthermia")
		expect(main.some((entry) => entry.empire === empire)).toBe(true)
		expect(record.declared).toBe(true)
		expect(state.wars.active.some((war) => war.attacker === rival && war.defender === empire && war.attackerGoal === "declared-crisis")).toBe(true)
	})
})
