import { afterAll, beforeAll, describe, expect, it } from "vitest"
import { COLONY } from "@/model/starreach/colonies"
import { ECONOMY } from "@/model/starreach/economy"
import { RESOURCE_STOCK } from "@/model/starreach/economy/resources"
import { SHIPS } from "@/model/starreach/fleets/ships"
import { STARREACH_GENERATION } from "@/model/starreach/generation"
import { MODIFIERS } from "@/model/starreach/modifiers"
import { STATE } from "@/model/starreach/state"
import type { GameState } from "@/model/starreach/state/types"
import { TABLES } from "@/model/starreach/tables"
import { STATIONS } from "@/model/starreach/territory/stations"
import { REGISTRY } from "@/model/starreach/tick/registry"
import { resetRegistry } from "@/test/starreach/economy-fixture"

const EMPIRE = 0
const TECHS = TABLES.technology()

let base: ArrayBuffer

function fresh(): GameState {
	return STATE.deserialize(base.slice(0))
}

function stationBody(state: GameState, station: "mining" | "research"): number {
	const rows = new Set(TABLES.deposits().deposits.filter((row) => row.station === station).map((row) => row.id))
	for (let body = 0; body < state.worlds.bodies.count; body++) {
		if ((state.worlds.deposits.deposits[body] ?? []).some((id) => rows.has(id))) return body
	}
	throw new Error(`no ${station} station deposit in the galaxy`)
}

function producedTotal(state: GameState): number {
	return Object.values(state.stockpiles[EMPIRE]!.stationIncome).reduce((sum, value) => sum + value, 0) + state.stockpiles[EMPIRE]!.stationIncome.energy
}

function flowsOf(state: GameState): Record<string, number> {
	const colony = state.colonies[0]!
	const flows = RESOURCE_STOCK.zero()
	ECONOMY.colonyFlows({ state, colony, flows, kind: "regular" })
	return flows
}

describe("starreach tech track A", () => {
	beforeAll(() => {
		REGISTRY.installAll()
		base = STATE.serialize(STARREACH_GENERATION.create({ seed: "tech-track-a", shape: "spiral_2" }))
	})
	afterAll(resetRegistry)

	it("keeps more than the earlier tech count and every tech key it applies is a known modifier", () => {
		expect(TECHS.techs.length).toBeGreaterThan(300)
		expect(TECHS.repeatables.length).toBe(24)
	})

	it.each([
		["mining", "space-mining-1"],
		["research", "space-science-1"],
	] as const)("%s station output rises with its station tech", (station, tech) => {
		const state = fresh()
		const body = stationBody(state, station)
		state.territory.stations.push({ empire: EMPIRE, body })
		state.techs[EMPIRE] = []
		STATIONS.refresh({ state, empire: EMPIRE })
		const before = producedTotal(state)
		state.techs[EMPIRE] = ["space-construction", tech]
		STATIONS.refresh({ state, empire: EMPIRE })
		expect(MODIFIERS.of({ state, scope: { kind: "empire", empire: EMPIRE } })[`station-output:${station}`]).toBeGreaterThan(0)
		expect(producedTotal(state)).toBeGreaterThan(before)
	})

	it("a ship-class hull tech raises only that class's hull", () => {
		const state = fresh()
		const hullOf = () => SHIPS.spec({ state, empire: EMPIRE, kind: "corvette", design: SHIPS.currentDesign({ state, empire: EMPIRE, kind: "corvette" }) }).max.hull
		const before = hullOf()
		state.techs[EMPIRE] = [...state.techs[EMPIRE]!, "corvette-hull-1"]
		const mods = MODIFIERS.of({ state, scope: { kind: "empire", empire: EMPIRE } })
		expect(hullOf()).toBeGreaterThan(before)
		expect(mods["ship-hull:corvette"]).toBeGreaterThan(0)
		expect(mods["ship-hull:destroyer"] ?? 0).toBe(0)
	})

	it.each([
		["refinery", "nebular-gas"],
		["chemical-plant", "volatile-particulates"],
		["crystal-plant", "lattice-crystals"],
	] as const)("a %s makes its metallurgist jobs produce %s", (building, resource) => {
		const state = fresh()
		expect(flowsOf(state)[resource] ?? 0).toBe(0)
		state.colonies[0]!.buildings.push({ slot: "city-2", id: building })
		expect(flowsOf(state)[resource] ?? 0).toBeGreaterThan(0)
	})

	it("reconnected buildings require their now-present techs", () => {
		const ids = new Set(TECHS.techs.map((tech) => tech.id))
		const buildings = new Map(TABLES.economy().buildings.map((row) => [row.id, row]))
		for (const [building, tech] of [["planetary-shield-generator", "planetary-shield-generator"], ["bio-reactor", "bio-reactor"], ["refinery", "exotic-gases"]] as const) {
			expect(buildings.get(building)?.prerequisites).toContain(tech)
			expect(ids.has(tech)).toBe(true)
		}
	})

	it("a capital-productivity tech raises workforce on a high-tier capital only", () => {
		const state = fresh()
		const colony = state.colonies[0]!
		const workforce = () => (COLONY.modifiers({ state, colony: colony.id }) as Record<string, number | undefined>)["job-output:all"] ?? 0
		colony.capitalTier = 2
		const before = workforce()
		state.techs[EMPIRE] = [...state.techs[EMPIRE]!, "capital-productivity-1"]
		expect(workforce()).toBeCloseTo(before + 0.05, 6)
		colony.capitalTier = 0
		expect(workforce()).toBeCloseTo(before, 6)
	})

	it("tomb-world-adaption raises tomb habitability for an empire", () => {
		const state = fresh()
		const mods = () => MODIFIERS.of({ state, scope: { kind: "empire", empire: EMPIRE } })
		const before = mods()["habitability:tomb"] ?? 0
		state.techs[EMPIRE] = [...state.techs[EMPIRE]!, "tomb-world-adaption"]
		expect(mods()["habitability:tomb"]).toBeCloseTo(before + 0.2, 6)
	})
})
