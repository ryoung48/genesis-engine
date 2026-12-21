import { beforeAll, describe, expect, it } from "vitest"
import { ACTOR_ROSTER } from "@/model/starreach/actors/roster"
import { FEDERATIONS } from "@/model/starreach/diplomacy/federations"
import { SUBJECTS } from "@/model/starreach/diplomacy/subjects"
import { STARREACH_GENERATION } from "@/model/starreach/generation"
import { TREE } from "@/model/starreach/research/tree"
import { SCORE } from "@/model/starreach/score"
import type { ScoreRow } from "@/model/starreach/score/types"
import type { GameState } from "@/model/starreach/state/types"
import { TABLES } from "@/model/starreach/tables"
import { TICK } from "@/model/starreach/tick"
import { REGISTRY } from "@/model/starreach/tick/registry"

const REGULAR = 15
const DAYS_PER_YEAR = 360
const C = TABLES.score().constants[0]
const BASE_TECH_POWER = TABLES.community().constants[0].techBasePower
const DIVISOR = TABLES.community().constants[0].techPowerCostDiv
const PRICES = new Map(TABLES.market().resources.map((row) => [row.id, row.marketPrice / row.marketAmount]))
const ERAS = { midGameStart: 3, endGameStart: 6 }
let base: GameState

function fresh(): GameState {
	return structuredClone(base)
}

function sampled(state: GameState, years: number): void {
	state.day = years * DAYS_PER_YEAR
	SCORE.year({ state })
}

function rowOf(state: GameState, empire: number): ScoreRow {
	return state.score.latest.find((row) => row.empire === empire)!
}

function quiet(state: GameState): void {
	for (const stock of state.stockpiles) {
		for (const resource of Object.keys(stock.net) as (keyof typeof stock.net)[]) {
			stock.net[resource] = 0
			stock.spent[resource] = 0
		}
	}
	for (const techs of state.techs) techs.length = 0
}

beforeAll(() => {
	REGISTRY.installAll()
	base = STARREACH_GENERATION.create({ seed: "score-a", shape: "spiral_2", eras: ERAS })
}, 120_000)

describe("score categories", () => {
	it("takes the weights from the game defines", () => {
		expect(C).toMatchObject({ scoreEconomicPower: 1, scoreTechPower: 0.25, scoreMilitaryPower: 0, scorePops: 0.02, scorePlanets: 50, scoreSystems: 10, scoreSubjects: 0.5, scoreFederationMembers: 0.1, scoreCrisisKills: 10, victoryYearDefault: 300 })
		expect(base.score.victoryYears).toBe(C.victoryYearDefault)
	})

	it("matches a hand-computed row for one empire", () => {
		const state = fresh()
		const empire = 4
		const owned = state.techs[empire]!.filter((id) => TREE.tech({ id })!.cost > 0).slice(0, 2)
		quiet(state)
		state.stockpiles[empire]!.net.energy = 7.5
		state.stockpiles[empire]!.net.minerals = 4
		state.stockpiles[empire]!.net.food = -3
		state.techs[empire] = owned
		state.score.crisisKills[String(empire)] = 3
		const colonies = state.colonies.filter((colony) => colony.empire === empire)
		const pops = colonies.reduce((sum, colony) => sum + colony.groups.reduce((inner, group) => inner + group.count, 0), 0)
		const systems = state.galaxy.systemOwner.filter((owner) => owner === empire).length
		const cost = state.techs[empire]!.reduce((sum, id) => sum + TREE.tech({ id })!.cost, 0)
		sampled(state, 1)
		const row = rowOf(state, empire)
		expect(row.economy).toBeCloseTo(7.5 * PRICES.get("energy")! + 4 * PRICES.get("minerals")!, 9)
		expect(row.tech).toBeCloseTo((BASE_TECH_POWER + cost / DIVISOR) * 0.25, 9)
		expect(row.fleet).toBe(0)
		expect(row.pops).toBeCloseTo(pops * 0.02, 9)
		expect(row.colonies).toBe(colonies.length * 50)
		expect(row.systems).toBe(systems * 10)
		expect(row.crisis).toBe(30)
		expect(row.subjects).toBe(0)
		expect(row.federation).toBe(0)
		expect(row.total).toBeCloseTo(row.economy + row.tech + row.pops + row.colonies + row.systems + row.crisis, 9)
		expect(cost).toBeGreaterThan(0)
		expect(colonies.length).toBeGreaterThan(0)
		expect(systems).toBeGreaterThan(0)
	})

	it("adds half of each subject's own score and a tenth of each federation partner's", () => {
		const state = fresh()
		quiet(state)
		SUBJECTS.create({ state, overlord: 0, subject: 1, preset: "vassal" })
		FEDERATIONS.create({ state, type: "standard", founder: 2, partner: 3 })
		sampled(state, 1)
		const own = (empire: number) => rowOf(state, empire).total - rowOf(state, empire).subjects - rowOf(state, empire).federation
		expect(rowOf(state, 0).subjects).toBeCloseTo(0.5 * own(1), 9)
		expect(rowOf(state, 1).subjects).toBe(0)
		expect(rowOf(state, 2).federation).toBeCloseTo(0.1 * own(3), 9)
		expect(rowOf(state, 3).federation).toBeCloseTo(0.1 * own(2), 9)
		expect(rowOf(state, 5).subjects + rowOf(state, 5).federation).toBe(0)
	})
})

describe("ranking", () => {
	it("leaves every actor out of the rows, the ranking and the history totals", () => {
		const state = fresh()
		const actor = state.actors.records[0]!.empire
		state.stockpiles[actor]!.net.energy = 1e9
		state.score.crisisKills[String(actor)] = 1000
		sampled(state, 1)
		expect(state.score.latest.length).toBeGreaterThan(0)
		for (const row of SCORE.ranked({ state })) expect(ACTOR_ROSTER.kindOf({ state, empire: row.empire })).toBe("regular")
		expect(state.score.latest.some((row) => row.empire === actor)).toBe(false)
		expect(state.score.history[0]![actor]).toBe(0)
		expect(state.score.history[0]!.length).toBe(state.stockpiles.length)
		expect(state.score.history[0]!.slice(0, REGULAR).every((total) => total > 0)).toBe(true)
	})

	it("skips eliminated empires", () => {
		const state = fresh()
		state.wars.eliminated.push(7)
		sampled(state, 1)
		expect(state.score.latest.some((row) => row.empire === 7)).toBe(false)
		expect(state.score.history[0]![7]).toBe(0)
	})

	it("sorts by total, highest first, with the lower empire index winning ties", () => {
		const state = fresh()
		quiet(state)
		state.score.crisisKills["9"] = 5000
		state.score.crisisKills["2"] = 1000
		sampled(state, 1)
		const ranked = SCORE.ranked({ state })
		expect(ranked[0]!.empire).toBe(9)
		expect(ranked[1]!.empire).toBe(2)
		for (let index = 1; index < ranked.length; index++) expect(ranked[index - 1]!.total).toBeGreaterThanOrEqual(ranked[index]!.total)
		const baseline = fresh()
		quiet(baseline)
		sampled(baseline, 1)
		const second = baseline.score.latest.findIndex((row, index) => baseline.score.latest.slice(0, index).some((other) => other.total === row.total))
		const high = baseline.score.latest[second]!.empire
		const low = baseline.score.latest.find((row) => row.total === baseline.score.latest[second]!.total)!.empire
		const tied = fresh()
		quiet(tied)
		tied.score.crisisKills[String(high)] = 100
		tied.score.crisisKills[String(low)] = 100
		sampled(tied, 1)
		const order = SCORE.ranked({ state: tied }).map((row) => row.empire)
		expect(order.slice(0, 2)).toEqual([low, high])
	})
})

describe("crisis kills and outcome", () => {
	it("credits each regular empire with a fleet in the system for every crisis ship destroyed there", () => {
		const state = fresh()
		const fleet = state.fleets.fleets.find((entry) => entry.empire < REGULAR && entry.travelLeft <= 0)!
		const crisis = state.actors.records[0]!.empire
		state.actors.crisis.empire = crisis
		const ship = { empire: crisis, system: fleet.system, kind: "corvette", alloys: 0, navalSize: 0 } as const
		SCORE.kills({ state, destroyed: [ship, ship, { ...ship, empire: fleet.empire }] })
		expect(state.score.crisisKills[String(fleet.empire)]).toBe(2)
		expect(state.score.crisisKills[String(crisis)]).toBeUndefined()
		SCORE.kills({ state, destroyed: [{ ...ship, system: -1 }] })
		expect(state.score.crisisKills[String(fleet.empire)]).toBe(2)
	})

	it("records the crisis state in the winner record", () => {
		const outcomes = ["none", "active", "defeated"].map((outcome) => {
			const state = fresh()
			state.score.victoryYears = 1
			if (outcome !== "none") state.actors.crisis.empire = state.actors.records[0]!.empire
			state.actors.crisis.defeated = outcome === "defeated"
			sampled(state, 1)
			return state.score.winner!.crisis
		})
		expect(outcomes).toEqual(["none", "active", "defeated"])
	})
})

describe("victory year", () => {
	it("records the top empire at the victory year and lets the run continue", () => {
		const state = STARREACH_GENERATION.create({ seed: "score-b", shape: "spiral_2", eras: ERAS, victoryYears: 2 })
		expect(state.score.victoryYears).toBe(2)
		TICK.advance({ state, days: DAYS_PER_YEAR })
		expect(state.score.winner).toBeNull()
		expect(state.score.history).toHaveLength(1)
		TICK.advance({ state, days: DAYS_PER_YEAR })
		expect(state.score.history).toHaveLength(2)
		const winner = state.score.winner!
		expect(winner.years).toBe(2)
		expect(winner.empire).toBe(SCORE.ranked({ state })[0]!.empire)
		expect(winner.score).toBe(SCORE.ranked({ state })[0]!.total)
		TICK.advance({ state, days: DAYS_PER_YEAR })
		expect(state.score.history).toHaveLength(3)
		expect(state.score.winner).toEqual(winner)
	}, 300_000)
})

describe("score history", () => {
	it("appends one row of per-empire totals a year and stays bounded", () => {
		const state = fresh()
		const cap = C.victoryYearMax
		for (let year = 1; year <= cap + 20; year++) sampled(state, year)
		expect(state.score.history).toHaveLength(cap)
		for (const row of state.score.history) expect(row).toHaveLength(state.stockpiles.length)
		expect(state.score.history.at(-1)![0]).toBe(rowOf(state, 0).total)
		expect(state.score.latest.length).toBeLessThanOrEqual(REGULAR + 5)
	})
})
