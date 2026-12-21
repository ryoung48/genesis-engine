import { afterEach, describe, expect, it } from "vitest"
import { AI_BUDGET } from "@/model/starreach/ai/budget"
import { FLEETS } from "@/model/starreach/fleets"
import { SHIPS } from "@/model/starreach/fleets/ships"
import { SHIPYARDS } from "@/model/starreach/fleets/yards"
import { STARBASE_RECORDS } from "@/model/starreach/starbases/records"
import type { GameState } from "@/model/starreach/state/types"
import { TABLES } from "@/model/starreach/tables"
import { STATIONS } from "@/model/starreach/territory/stations"
import { WAR_RECORDS } from "@/model/starreach/war/records"
import { REGISTRY } from "@/model/starreach/tick/registry"
import { quietGame } from "./fleets-fixture"

const EMPIRE = 0
const ENTRIES = TABLES.aiBudget().entries

function game(): GameState {
	return quietGame({ seed: "ai-budget-1", sources: [] })
}

function total({ state, ids }: { state: GameState; ids: string[] }): number {
	return ids.reduce(
		(sum, id) => sum + (state.stockpiles[EMPIRE]!.budget[id] ?? 0),
		0,
	)
}

describe("starreach ai budget", () => {
	afterEach(() => {
		REGISTRY.install({ domains: [] })
	})

	it("splits the income by weight over the entries that hold", () => {
		const stocks: Record<string, number> = {}
		AI_BUDGET.allocate({
			income: 100,
			held: 1000,
			stocks,
			allocations: [
				{ id: "a", weight: 3, min: 0, max: Number.POSITIVE_INFINITY },
				{ id: "b", weight: 1, min: 0, max: Number.POSITIVE_INFINITY },
			],
		})
		expect(stocks.a).toBeCloseTo(75, 9)
		expect(stocks.b).toBeCloseTo(25, 9)
	})

	it("fills desired minimums first, capped at what the empire holds", () => {
		const stocks: Record<string, number> = {}
		AI_BUDGET.allocate({
			income: 100,
			held: 50,
			stocks,
			allocations: [
				{ id: "a", weight: 1, min: 500, max: Number.POSITIVE_INFINITY },
				{ id: "b", weight: 9, min: 0, max: Number.POSITIVE_INFINITY },
			],
		})
		expect(stocks.a).toBeCloseTo(55, 9)
		expect(stocks.b).toBeCloseTo(45, 9)
	})

	it("passes the overflow above a desired maximum to the entries with room", () => {
		const stocks: Record<string, number> = { a: 90 }
		AI_BUDGET.allocate({
			income: 100,
			held: 1000,
			stocks,
			allocations: [
				{ id: "a", weight: 1, min: 0, max: 100 },
				{ id: "b", weight: 1, min: 0, max: Number.POSITIVE_INFINITY },
			],
		})
		expect(stocks.a).toBeCloseTo(100, 9)
		expect(stocks.b).toBeCloseTo(90, 9)
	})

	it("reserves a district for a stalled capital while leaving minerals for a station", () => {
		const state = game()
		const home = state.colonies[EMPIRE]!
		state.empireTypes[EMPIRE]!.origin = "default"
		home.districts.city = 3
		home.report.unemployed = [1000]
		home.report.openJobs = 0
		const stock = state.stockpiles[EMPIRE]!
		stock.budgetStarted = true
		stock.resources.minerals = 600
		stock.net.minerals = 0
		stock.budget.minerals_expenditure_planets_low = 100
		stock.budget.minerals_expenditure_stations_low = 500
		AI_BUDGET.month({ state, empire: EMPIRE })
		expect(
			AI_BUDGET.available({
				state,
				empire: EMPIRE,
				category: "planets",
				resource: "minerals",
			}),
		).toBe(500)
		expect(
			AI_BUDGET.available({
				state,
				empire: EMPIRE,
				category: "stations",
				resource: "minerals",
			}),
		).toBe(100)
	})

	it("carries planet savings across the 1000 mineral threshold without creating funds", () => {
		const state = game()
		const stock = state.stockpiles[EMPIRE]!
		state.colonies[0]!.districts.city = 5
		stock.resources.minerals = 1000
		stock.budgetStarted = true
		stock.net.minerals = 0
		stock.budget.minerals_expenditure_planets_low = 485
		AI_BUDGET.month({ state, empire: EMPIRE })
		expect(stock.budget.minerals_expenditure_planets_low).toBeUndefined()
		expect(stock.budget.minerals_expenditure_planets_med).toBe(485)
		expect(
			total({
				state,
				ids: ENTRIES.filter((row) => row.resource === "minerals").map(
					(row) => row.id,
				),
			}),
		).toBeLessThanOrEqual(1000)
	})

	it("the first month shares the starting stockpile, and the stocks never exceed what is held", () => {
		const state = game()
		const stock = state.stockpiles[EMPIRE]!
		AI_BUDGET.month({ state, empire: EMPIRE })
		expect(stock.budgetStarted).toBe(true)
		for (const resource of ["alloys", "energy", "minerals", "unity"] as const) {
			const ids = ENTRIES.filter((entry) => entry.resource === resource).map(
				(entry) => entry.id,
			)
			expect(total({ state, ids })).toBeLessThanOrEqual(
				stock.resources[resource] + 1e-6,
			)
		}
		expect(
			total({
				state,
				ids: ENTRIES.filter(
					(entry) => entry.resource === "alloys" && entry.category === "ships",
				).map((entry) => entry.id),
			}),
		).toBeGreaterThan(0)
	})

	it("a spend is drawn from its category and a category without entries stays unrestricted", () => {
		const state = game()
		const stock = state.stockpiles[EMPIRE]!
		AI_BUDGET.month({ state, empire: EMPIRE })
		const before = AI_BUDGET.available({
			state,
			empire: EMPIRE,
			category: "ships",
			resource: "alloys",
		})
		AI_BUDGET.draw({
			state,
			empire: EMPIRE,
			category: "ships",
			cost: { alloys: before / 2 },
		})
		expect(
			AI_BUDGET.available({
				state,
				empire: EMPIRE,
				category: "ships",
				resource: "alloys",
			}),
		).toBeCloseTo(before / 2, 9)
		expect(
			AI_BUDGET.affords({
				state,
				empire: EMPIRE,
				category: "ships",
				cost: { alloys: before },
			}),
		).toBe(false)
		expect(
			AI_BUDGET.available({
				state,
				empire: EMPIRE,
				category: "ships",
				resource: "unity",
			}),
		).toBe(Number.POSITIVE_INFINITY)
		expect(stock.budgetStarted).toBe(true)
	})

	it("recently lost a war while the loser's truce with the other side holds", () => {
		const state = game()
		state.wars.records.push({ id: 0, attacker: 1, defender: EMPIRE, casusBelli: "claim", attackerGoal: "conquest", defenderGoal: "conquest", start: 0, end: state.day, members: [{ empire: 1, side: "attackers" }, { empire: EMPIRE, side: "defenders" }], battles: [], samples: [], outcome: "attackers-won", how: "agreed", systemsTransferred: 0, systemsReturned: 0, coloniesTransferred: 0, subjugated: false, released: false })
		expect(WAR_RECORDS.recentlyLost({ state, empire: EMPIRE })).toBe(false)
		WAR_RECORDS.addTruce({ state, a: 1, b: EMPIRE, until: state.day + 10 })
		expect(WAR_RECORDS.recentlyLost({ state, empire: EMPIRE })).toBe(true)
		expect(WAR_RECORDS.recentlyLost({ state, empire: 1 })).toBe(false)
		state.day += 10
		expect(WAR_RECORDS.recentlyLost({ state, empire: EMPIRE })).toBe(false)
	})

	it("the station budget opens only while a body in the borders can take a station", () => {
		const state = game()
		const entry = "minerals_expenditure_stations_expand"
		const id = ENTRIES.find((row) => row.id.replaceAll("-", "_") === entry)!.id
		AI_BUDGET.month({ state, empire: EMPIRE })
		expect(id in state.stockpiles[EMPIRE]!.budget).toBe(STATIONS.candidates({ state, empire: EMPIRE }).length > 0)
		for (const { body } of STATIONS.candidates({ state, empire: EMPIRE })) state.territory.stations.push({ empire: EMPIRE, body })
		expect(STATIONS.candidates({ state, empire: EMPIRE })).toHaveLength(0)
		AI_BUDGET.month({ state, empire: EMPIRE })
		expect(id in state.stockpiles[EMPIRE]!.budget).toBe(false)
	})

	it("a budget that has not started leaves every spender unrestricted", () => {
		const state = game()
		expect(
			AI_BUDGET.affords({
				state,
				empire: EMPIRE,
				category: "ships",
				cost: { alloys: 1e9 },
			}),
		).toBe(true)
	})

	it("a build charged through apply draws exactly the resources the command took", () => {
		const state = game()
		AI_BUDGET.month({ state, empire: EMPIRE })
		const stock = state.stockpiles[EMPIRE]!
		stock.budget.alloys_expenditure_ships = 1000
		const yard = SHIPYARDS.yardOf({ state, empire: EMPIRE })
		const ship = "corvette"
		const cost = SHIPYARDS.specOf({
			state,
			command: { kind: "build-ship", empire: EMPIRE, yard, ship },
		}).cost.alloys!
		const budgetBefore = AI_BUDGET.available({
			state,
			empire: EMPIRE,
			category: "ships",
			resource: "alloys",
		})
		const heldBefore = stock.resources.alloys
		const result = AI_BUDGET.apply({
			state,
			category: "ships",
			command: { kind: "build-ship", empire: EMPIRE, yard, ship },
		})
		expect(result.accepted).toBe(true)
		expect(heldBefore - stock.resources.alloys).toBeCloseTo(cost, 9)
		expect(
			budgetBefore -
				AI_BUDGET.available({
					state,
					empire: EMPIRE,
					category: "ships",
					resource: "alloys",
				}),
		).toBeCloseTo(cost, 9)
	})

	it("mega shipyard stages and a juggernaut add build capacity at their system", () => {
		const state = game()
		const home = state.galaxy.homes[EMPIRE]!
		const base = STARBASE_RECORDS.shipyardSlots({
			state,
			system: home,
			empire: EMPIRE,
		})!
		const stages = TABLES.megastructures().megastructureStages.filter(
			(row) =>
				row.family === "orbital-dockyard" &&
				row.id !== "orbital-dockyard-ruined",
		)
		expect(stages.map((row) => row.shipyardCapacity)).toEqual([
			0, 5, 10, 20, 20,
		])
		state.megastructures.sites.push({
			id: 9001,
			empire: EMPIRE,
			family: "orbital-dockyard",
			stage: stages[2]!.id,
			target: "",
			system: home,
			body: -1,
			ship: -1,
			remaining: 0,
		})
		expect(
			STARBASE_RECORDS.shipyardSlots({ state, system: home, empire: EMPIRE }),
		).toBe(base + 10)
		expect(
			TABLES.ships().hulls.find((row) => row.id === "juggernaut")!
				.shipyardCapacity,
		).toBe(10)
		const ship = {
			...SHIPS.create({
				state,
				empire: EMPIRE,
				kind: "corvette",
				design: SHIPS.currentDesign({
					state,
					empire: EMPIRE,
					kind: "corvette",
				}),
			}),
			kind: "juggernaut" as const,
		}
		FLEETS.spawn({
			state,
			empire: EMPIRE,
			system: home,
			role: "military",
			ships: [ship],
		})
		expect(
			STARBASE_RECORDS.shipyardSlots({ state, system: home, empire: EMPIRE }),
		).toBe(base + 20)
	})
})
