import { beforeAll, describe, expect, it } from "vitest"
import { ORIGIN_CHAINS } from "@/model/starreach/origin-chains"
import { STARREACH_GENERATION } from "@/model/starreach/generation"
import type { GameState } from "@/model/starreach/state/types"
import { TABLES } from "@/model/starreach/tables"
import { TICK } from "@/model/starreach/tick"
import { REGISTRY } from "@/model/starreach/tick/registry"

const TABLE = TABLES.originChains()
const ORIGINAL = new Map(TABLES.origins().origins.map((row) => [row.id, row.weight]))
const REGULAR = TABLES.galaxySize().scenario[0].numEmpireDefault
const states = new Map<string, GameState>()

function force(origin: string): void {
	for (const row of TABLES.origins().origins) row.weight = row.id === origin ? { base: 1e9, modifiers: [] } : ORIGINAL.get(row.id)!
}

function homeOf(state: GameState, origin: string): number {
	return state.empireTypes.slice(0, REGULAR).findIndex((type) => type.origin === origin)
}

beforeAll(() => {
	REGISTRY.installAll()
	for (const origin of ["shattered-ring", "fear-of-the-dark", "galactic-doorstep"]) {
		force(origin)
		states.set(origin, STARREACH_GENERATION.create({ seed: "o24-a", shape: "spiral_2" }))
	}
}, 300_000)

describe("origin chain table", () => {
	it("cites the file delays and project costs", () => {
		expect(TABLE.constants[0]).toEqual({ yearDays: 360, ringColonyPops: 100 })
		expect(TABLE.ringSections.map((row) => row.planets.find((planet) => planet.colonize)?.colonizeDays)).toEqual([2700, 5400])
		expect(TABLE.projects.map((row) => [row.id, row.success[0]!.event, row.success[0]!.days])).toEqual([["a-closer-look-project", "origin.1011", 0], ["the-gateway-cannon-project", "origin.1015", 1]])
		expect(TABLE.events.map((row) => row.id)).toContain("origin.6000")
	})
})

describe("shattered ring", () => {
	it("replaces two ruined ring worlds with sections and schedules the AI colonies", () => {
		const state = states.get("shattered-ring")!
		const empire = homeOf(state, "shattered-ring")
		expect(empire).toBeGreaterThanOrEqual(0)
		const habitable = state.originChains.ringColonies.filter((entry) => entry.empire === empire)
		expect(habitable.map((entry) => entry.day)).toEqual([2700, 5400])
		for (const entry of habitable) expect(state.worlds.bodies.classId[entry.body]).toBe("ring-shattered-habitable")
		expect(state.worlds.deposits.deposits[state.worlds.bodies.system.findIndex((system, body) => system === state.galaxy.homes[empire] && state.worlds.bodies.classId[body] === "star-g")]).toContain("energy-10")
	})

	it("colonizes the sections on schedule", () => {
		const state = states.get("shattered-ring")!
		const empire = homeOf(state, "shattered-ring")
		TICK.advance({ state, days: 2760 })
		expect(state.originChains.ringColonies.filter((entry) => entry.empire === empire)).toHaveLength(1)
		expect(state.colonies.filter((colony) => colony.empire === empire).length).toBeGreaterThanOrEqual(2)
	}, 300_000)
})

describe("fear of the dark", () => {
	it("starts with a divider station, haven pops and the yearly pulse", () => {
		const state = states.get("fear-of-the-dark")!
		const empire = homeOf(state, "fear-of-the-dark")
		const holding = ORIGIN_CHAINS.holdingOf({ state, empire })!
		expect(holding.havenPops).toBeGreaterThan(0)
		expect(holding.nextPulse).toBe(360)
		expect(state.territory.stations.some((station) => station.empire === empire && state.worlds.bodies.classId[station.body] === "broken")).toBe(true)
	})

	it("fires the yearly event", () => {
		const state = states.get("fear-of-the-dark")!
		const empire = homeOf(state, "fear-of-the-dark")
		TICK.advance({ state, days: 400 })
		expect(state.originChains.fired["origin.6000"]).toBeGreaterThan(0)
		expect(ORIGIN_CHAINS.holdingOf({ state, empire })!.nextPulse).toBe(720)
	}, 300_000)
})

describe("galactic doorstep", () => {
	it("places a ruined gateway and opens the chain", () => {
		const state = states.get("galactic-doorstep")!
		const empire = homeOf(state, "galactic-doorstep")
		const system = state.galaxy.homes[empire]!
		TICK.advance({ state, days: 60 })
		expect(state.originChains.fired["origin.1001"]).toBe(1)
		expect(state.megastructures.sites.some((site) => site.system === system && site.stage === "gate-ruined")).toBe(true)
		expect(state.originChains.timers.some((timer) => timer.event === "origin.1000")).toBe(true)
	}, 300_000)
})
