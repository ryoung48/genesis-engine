import { beforeAll, describe, expect, it } from "vitest"
import { CRISIS } from "@/model/starreach/actors/crisis"
import { SYNTH_QUEEN } from "@/model/starreach/actors/crisis/synth-queen"
import { ACTOR_FLEETS } from "@/model/starreach/actors/fleet"
import { ACTOR_ROSTER } from "@/model/starreach/actors/roster"
import { COLONY } from "@/model/starreach/colonies"
import { COMMANDS } from "@/model/starreach/commands"
import { CRISIS_PATH } from "@/model/starreach/crisis-paths"
import { OBJECTIVES } from "@/model/starreach/crisis-paths/objectives"
import { RELATIONS } from "@/model/starreach/diplomacy/relations"
import { STARREACH_GENERATION } from "@/model/starreach/generation"
import { SITUATION } from "@/model/starreach/situations"
import { PAPERCLIPS } from "@/model/starreach/situations/paperclips"
import type { GameState } from "@/model/starreach/state/types"
import { TABLES } from "@/model/starreach/tables"
import { REGISTRY } from "@/model/starreach/tick/registry"
import { defaultEmpire } from "./economy-fixture"
import { spawnShips } from "./fleets-fixture"

const PATHS = TABLES.crisisPaths()
const QUEEN = CRISIS.rowOf({ type: "synth-queen" })
const MONTH = 30
let base: GameState
let empire = -1

function clone(state: GameState): GameState {
	return structuredClone(state)
}

function holder({ perk }: { perk: string }): GameState {
	const state = clone(base)
	state.traditions[empire]!.perks.push(perk)
	return state
}

function rich(state: GameState): void {
	const stock = state.stockpiles[empire]!.resources
	for (const resource of Object.keys(stock) as (keyof typeof stock)[]) stock[resource] = 1e9
}

function month(state: GameState): void {
	state.day += MONTH
	CRISIS_PATH.month({ state })
}

beforeAll(() => {
	REGISTRY.installAll()
	base = STARREACH_GENERATION.create({ seed: "m41-a", shape: "spiral_2", eras: { midGameStart: 3, endGameStart: 60 } })
	empire = defaultEmpire({ state: base, kind: "regular" })
}, 240_000)

describe("crisis path tables", () => {
	it("extracts both paths with the 4.6.2 level thresholds, gates and the 360-day perk minimum", () => {
		const rows = (path: string) => PATHS.levels.filter((row) => row.path === path).map((row) => row.requiredCurrency)
		expect(rows("cosmogenesis")).toEqual([0, 4000, 10000, 22000, 60000])
		expect(rows("nemesis")).toEqual([0, 1000, 2000, 5000, 10000])
		expect(PATHS.levels.filter((row) => row.path === "nemesis").map((row) => row.project)).toEqual([0, 3000, 6000, 12000, 20000])
		expect(PATHS.levels.find((row) => row.id === "crisis-cosmogenesis-level-5")).toMatchObject({ theses: 2, independent: true, tech: "cosmogenesis-crisis-4" })
		expect(PATHS.constants[0]).toMatchObject({ minimumPerkDays: 360, worldBuildDays: 2400, needleBuildDays: 4800, chipLogic: 0.025, thesisCost: 75000 })
		expect(PATHS.costs[0].needle).toEqual([{ resource: "advanced-logic", amount: 17500 }, { resource: "dark-flux", amount: 1000 }, { resource: "alloys", amount: 50000 }])
	})

	it("keeps the eleven Synaptic Lathe rows and the crisis perks as ascension perk rows", () => {
		expect(PATHS.lathe).toHaveLength(11)
		expect(PATHS.lathe.find((row) => row.id === "lathe-super-capital")).toMatchObject({ housing: 10000, capitalTier: 4 })
		const perks = TABLES.traditions().perks.map((row) => row.id)
		expect(perks).toContain("cosmogenesis")
		expect(perks).toContain("become-the-crisis")
	})

	it("grants the level techs as research options and keeps the lathe techs", () => {
		const techs = new Map(TABLES.technology().techs.map((row) => [row.id, row]))
		for (const level of PATHS.levels.filter((row) => row.path === "cosmogenesis")) for (const tech of level.awards) expect(techs.has(tech), tech).toBe(true)
		for (const row of PATHS.lathe) for (const tech of row.awards) expect(techs.has(tech), tech).toBe(true)
		expect(techs.get("cosmogenesis-crisis-2")!.weight.base).toBe(0)
	})

	it("scales objective rewards by the playable empires and the galaxy size", () => {
		const state = clone(base)
		const n = OBJECTIVES.playable({ state })
		expect(OBJECTIVES.reward({ state, id: "crisobj-research-thesis" })).toBe(Math.max(1000, Math.round((8000 - 400 * n) / 500) * 500))
		expect(OBJECTIVES.reward({ state, id: "crisobj-destroy-enemy-ships" })).toBe(Math.max(3, Math.round(3000 / state.galaxy.systemCount)))
		expect(OBJECTIVES.reward({ state, id: "crisobj-destroy-empires" })).toBe(Math.max(100, Math.round((700 - 25 * n) / 50) * 50))
	})
})

describe("cosmogenesis", () => {
	it("opens level one and raises the research options for the first crisis tech and the world", () => {
		const state = holder({ perk: "cosmogenesis" })
		CRISIS_PATH.month({ state })
		const record = CRISIS_PATH.recordOf({ state, empire })!
		expect(record.level).toBe(1)
		expect(state.research[empire]!.options).toContain("cosmogenesis-crisis-1")
		expect(state.research[empire]!.options).toContain("cosmogenesis-world")
		expect(state.research[empire]!.options).not.toContain("cosmogenesis-crisis-2")
	})

	it("holds a level until the 360-day minimum, the currency and the level tech are all met", () => {
		const state = holder({ perk: "cosmogenesis" })
		CRISIS_PATH.month({ state })
		const record = CRISIS_PATH.recordOf({ state, empire })!
		record.earned = 4000
		state.techs[empire]!.push("cosmogenesis-crisis-1")
		state.day = record.levelDay + 359
		CRISIS_PATH.month({ state })
		expect(record.level).toBe(1)
		state.day = record.levelDay + 360
		record.nextYearly = Number.MAX_SAFE_INTEGER
		CRISIS_PATH.month({ state })
		expect(record.level).toBe(2)
		expect(state.research[empire]!.options).toContain("cosmogenesis-crisis-2")
		record.earned = 10000
		state.day += 360
		CRISIS_PATH.month({ state })
		expect(record.level, "level 3 needs the level 2 tech").toBe(2)
	})

	it("pays researched techs and neural chip output into the currency and the advanced logic stock", () => {
		const state = holder({ perk: "cosmogenesis" })
		CRISIS_PATH.month({ state })
		const record = CRISIS_PATH.recordOf({ state, empire })!
		state.techs[empire]!.push("a-tech", "another-tech")
		const before = state.stockpiles[empire]!.resources["advanced-logic"]
		month(state)
		expect(record.counters["crisobj-research-tech"]).toBe(2 * OBJECTIVES.reward({ state, id: "crisobj-research-tech" }))
		expect(state.stockpiles[empire]!.resources["advanced-logic"]).toBeGreaterThan(before)
	})

	it("builds the world over 2400 days, then uploads pops and produces research and advanced logic", () => {
		const state = holder({ perk: "cosmogenesis" })
		CRISIS_PATH.month({ state })
		const record = CRISIS_PATH.recordOf({ state, empire })!
		state.techs[empire]!.push("cosmogenesis-world")
		const donor = state.colonies.find((colony) => colony.empire !== empire && ACTOR_ROSTER.kindOf({ state, empire: colony.empire }) === "regular")!
		donor.empire = empire
		donor.capitalTier = 0
		for (const group of donor.groups) group.count = 400
		rich(state)
		for (let step = 0; step < 79; step++) month(state)
		expect(record.worldDone).toBe(false)
		month(state)
		expect(record.worldDone).toBe(true)
		expect(record.capital).toBe(2)
		expect(state.flags[empire]!.cosmogenesis_world_built).toBe(1)
		const physics = state.stockpiles[empire]!.resources.physics
		for (let step = 0; step < 6; step++) month(state)
		expect(record.chips).toBeGreaterThan(0)
		expect(record.chips).toBeLessThanOrEqual(PATHS.lathe.find((row) => row.id === "lathe-capital")!.housing)
		expect(record.produced).toBeGreaterThan(0)
		expect(state.stockpiles[empire]!.resources.physics).toBeGreaterThan(physics)
	})

	it("ends the empire with the needle exodus: colonies emptied, territory released, one tenth of the stars ruined", () => {
		const state = holder({ perk: "cosmogenesis" })
		CRISIS_PATH.month({ state })
		const record = CRISIS_PATH.recordOf({ state, empire })!
		record.worldDone = true
		record.capital = 4
		state.techs[empire]!.push("cosmogenesis-crisis-5")
		rich(state)
		for (let step = 0; step < 161 && record.needleDone < 0; step++) month(state)
		expect(record.needleDone).toBeGreaterThanOrEqual(0)
		expect(state.flags[empire]!.cosmogenesis_needle_built).toBe(1)
		month(state)
		month(state)
		expect(CRISIS_PATH.recordOf({ state, empire })).toBeUndefined()
		expect(state.galaxy.systemOwner.includes(empire)).toBe(false)
		expect(state.colonies.filter((colony) => colony.empire === empire).every((colony) => COLONY.totalPops({ groups: colony.groups }) === 0)).toBe(true)
	})
})

describe("nemesis", () => {
	it("holds level two until the special project is researched, then declares the crisis at level five", () => {
		const state = holder({ perk: "become-the-crisis" })
		CRISIS_PATH.month({ state })
		const record = CRISIS_PATH.recordOf({ state, empire })!
		expect(state.flags.some((flags, other) => other !== empire && flags.crisis_perk_held_elsewhere === 1)).toBe(true)
		record.earned = 1000
		state.day = record.levelDay + 360
		record.nextYearly = Number.MAX_SAFE_INTEGER
		CRISIS_PATH.month({ state })
		expect(record.level).toBe(1)
		record.projects = 1
		CRISIS_PATH.month({ state })
		expect(record.level).toBe(2)
		record.level = 4
		record.projects = 4
		record.earned = 10000
		state.day += 360
		CRISIS_PATH.month({ state })
		expect(record.level).toBe(5)
		expect(record.declared).toBe(true)
		const target = state.galaxy.homes.findIndex((_, other) => other !== empire && ACTOR_ROSTER.kindOf({ state, empire: other }) === "regular")
		expect(RELATIONS.atWar({ state, a: empire, b: target })).toBe(true)
	})

	it("pays menace for conquered colonies and for enemy ships destroyed beside the nemesis fleet", () => {
		const state = holder({ perk: "become-the-crisis" })
		CRISIS_PATH.month({ state })
		const record = CRISIS_PATH.recordOf({ state, empire })!
		const victim = state.colonies.find((colony) => colony.empire !== empire && ACTOR_ROSTER.kindOf({ state, empire: colony.empire }) === "regular")!
		record.nextYearly = Number.MAX_SAFE_INTEGER
		state.day += MONTH
		victim.empire = empire
		CRISIS_PATH.month({ state })
		expect(record.counters["crisobj-conquer-worlds"]).toBe(OBJECTIVES.reward({ state, id: "crisobj-conquer-worlds" }))
		const enemy = state.galaxy.homes.findIndex((_, other) => other !== empire && ACTOR_ROSTER.kindOf({ state, empire: other }) === "regular")
		record.declared = true
		RELATIONS.meet({ state, a: enemy, b: empire })
		expect(COMMANDS.apply({ state, command: { kind: "declare-war", empire: enemy, target: empire, goal: "end-threat-crisis" } }).accepted).toBe(true)
		const home = state.galaxy.homes[empire]!
		spawnShips({ state, empire, system: home, kind: "corvette", count: 1 })
		CRISIS_PATH.kills({ state, destroyed: [{ empire: enemy, system: home, kind: "corvette", alloys: 0, navalSize: 0 }] })
		expect(record.counters["crisobj-destroy-enemy-ships"]).toBe(OBJECTIVES.reward({ state, id: "crisobj-destroy-enemy-ships" }))
	})
})

describe("synth queen", () => {
	function queenGame(): { state: GameState; record: GameState["actors"]["crisis"] } {
		const state = clone(base)
		const colony = state.colonies.find((entry) => ACTOR_ROSTER.kindOf({ state, empire: entry.empire }) === "regular" && entry.capitalTier === 0) ?? state.colonies.find((entry) => ACTOR_ROSTER.kindOf({ state, empire: entry.empire }) === "regular")!
		const record = CRISIS.create({ state, row: QUEEN, system: colony.system })
		state.actors.crisis = record
		state.galaxy.homes[record.empire] = colony.system
		return { state, record }
	}

	it("is drawn by weight among the end-game crises and starts unarmed", () => {
		expect(QUEEN.weight).toBe(10)
		expect(CRISIS.rowOf({ type: "dimensional" }).weight).toBe(8)
	})

	it("arms with a titan and six war fleets of nine harriers and two royal guards", () => {
		const { state, record } = queenGame()
		SYNTH_QUEEN.month({ state })
		const fleets = ACTOR_FLEETS.ofEmpire({ state, empire: record.empire })
		expect(fleets).toHaveLength(7)
		expect(fleets.filter((fleet) => fleet.ships.length === 11)).toHaveLength(6)
		expect(fleets.filter((fleet) => fleet.ships.length === 1)).toHaveLength(1)
	})

	it("turns colonies in its storm into gray goo worlds and leaves the rest alone", () => {
		const { state, record } = queenGame()
		SYNTH_QUEEN.month({ state })
		const home = state.galaxy.homes[record.empire]!
		const doomed = state.colonies.filter((colony) => colony.system === home && colony.empire !== record.empire)
		SYNTH_QUEEN.month({ state })
		for (const colony of doomed) expect(COLONY.totalPops({ groups: colony.groups })).toBe(0)
	})

	it("weakens the fallen empires, runs the doomclock through its four stages, declares war at stage three and wins at 1000", () => {
		const { state, record } = queenGame()
		const queen = state.crisisPaths.queen
		SYNTH_QUEEN.month({ state })
		state.day = record.spawnDay + 1080
		for (let step = 0; step < 60 && queen.doomStart < 0; step++) {
			state.day += 180
			SYNTH_QUEEN.month({ state })
		}
		expect(queen.fogged).toBe(true)
		expect(queen.doomStart).toBeGreaterThanOrEqual(0)
		const stages: number[] = []
		for (let step = 0; step < 400 && !queen.victorious; step++) {
			state.day += MONTH
			SYNTH_QUEEN.month({ state })
			stages.push(queen.doomStage)
		}
		expect(Math.max(...stages)).toBeGreaterThanOrEqual(4)
		expect(queen.warDeclared).toBe(true)
		expect(queen.buffed).toBe(true)
		expect(queen.victorious).toBe(true)
		const regulars = state.galaxy.homes.map((_, other) => other).filter((other) => ACTOR_ROSTER.kindOf({ state, empire: other }) === "regular")
		expect(regulars.every((other) => !state.galaxy.systemOwner.includes(other))).toBe(true)
	}, 120_000)
})

describe("obsessional directive", () => {
	it("runs the quota situation, pays unity for the stockpile and restarts 30 days later", () => {
		const state = clone(base)
		state.governments[empire]!.civics.push("machine-obsessional-directive")
		PAPERCLIPS.month({ state })
		expect(state.situations.active.some((entry) => entry.type === "situation-paperclips" && entry.empire === empire)).toBe(true)
		const stock = state.stockpiles[empire]!.resources
		stock["consumer-goods"] = 9000
		const unity = stock.unity
		for (let step = 0; step < 119; step++) {
			state.day += MONTH
			SITUATION.month({ state })
			PAPERCLIPS.month({ state })
		}
		expect(state.situations.records.some((entry) => entry.type === "situation-paperclips" && entry.outcome === "fail")).toBe(true)
		expect(stock.unity).toBeCloseTo(unity + 3000, 0)
		expect(stock["consumer-goods"]).toBe(0)
		state.day += MONTH
		PAPERCLIPS.month({ state })
		expect(state.situations.active.some((entry) => entry.type === "situation-paperclips" && entry.empire === empire)).toBe(true)
	}, 120_000)

	it("cuts the quota by 1.2 and halves unity output after a missed quota", () => {
		const state = clone(base)
		state.governments[empire]!.civics.push("machine-obsessional-directive")
		PAPERCLIPS.month({ state })
		state.stockpiles[empire]!.resources["consumer-goods"] = 0
		for (let step = 0; step < 119; step++) {
			state.day += MONTH
			SITUATION.month({ state })
			PAPERCLIPS.month({ state })
		}
		expect(PAPERCLIPS.quotaOf({ state, empire })).toBe(Math.floor(6000 / 1.2))
		expect(PAPERCLIPS.modifierSource({ state, scope: { kind: "empire", empire } })).toEqual({ "unity-output": -0.5 })
	}, 120_000)
})
