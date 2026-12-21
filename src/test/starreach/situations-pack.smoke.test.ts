import { afterAll, beforeAll, describe, expect, it } from "vitest"
import { STARREACH_GENERATION } from "@/model/starreach/generation"
import { MODIFIERS } from "@/model/starreach/modifiers"
import { STARBASE_CATALOG } from "@/model/starreach/starbases/catalog"
import { STARBASE_RECORDS } from "@/model/starreach/starbases/records"
import { SITUATION } from "@/model/starreach/situations"
import { SITUATION_NATIVES } from "@/model/starreach/situations/natives"
import { SITUATION_STARTS } from "@/model/starreach/situations/starts"
import { STATE } from "@/model/starreach/state"
import type { GameState } from "@/model/starreach/state/types"
import { TABLES } from "@/model/starreach/tables"
import { REGISTRY } from "@/model/starreach/tick/registry"
import { defaultEmpire, resetRegistry } from "./economy-fixture"

const PACK = [
	"situation_living_snow",
	"situation_mysterious_labyrinth",
	"situation_gravity_well",
	"situation_geomagnetic_storm",
	"relentless_industrialists_situation",
	"situation_toxic_knights",
	"situation_terravore_consume_planet",
	"mercenary_dividends",
	"fallen_empires_situation",
]
const DEFERRED: Record<string, string> = {
	situation_stellarite_infested_star: "M24",
	situation_negative_mass: "M24",
	leviathan_celebration_opportunity: "M24",
	situation_tainted_voidspawn: "M24",
	situation_kaleidoscope: "M51",
	shroudwalker_spy_network: "unscheduled",
	mindwardens_dividends: "unscheduled",
}

let base: ArrayBuffer
let empire = -1

function fresh(): GameState {
	return STATE.deserialize(base.slice(0))
}

function colonyOf(state: GameState): number {
	return state.colonies.find((colony) => colony.empire === empire)!.id
}

function months(state: GameState, count: number): void {
	for (let index = 0; index < count; index++) {
		state.day += 30
		SITUATION.month({ state })
	}
}

describe("starreach situations pack I", () => {
	beforeAll(() => {
		REGISTRY.install({ domains: [REGISTRY.REGISTRATIONS.empire, REGISTRY.REGISTRATIONS.economy, REGISTRY.REGISTRATIONS.situations] })
		const state = STARREACH_GENERATION.create({ seed: "situations-pack", shape: "spiral_2" })
		empire = defaultEmpire({ state, kind: "regular" })
		base = STATE.serialize(state)
	})

	afterAll(() => {
		resetRegistry()
	})

	it("compiles the nine startable rows and marks the rest with the milestone that builds their start", () => {
		const rows = new Map(TABLES.situations().situations.map((row) => [row.key, row]))
		for (const key of PACK) {
			const row = rows.get(key)!
			expect(row.status, key).toBe("built")
			expect(row.stages.length, key).toBeGreaterThan(0)
			expect(row.approaches.some((approach) => approach.isDefault), key).toBe(true)
		}
		for (const [key, milestone] of Object.entries(DEFERRED)) expect(rows.get(key)!.status, key).toBe(milestone)
		expect(TABLES.situations().starts.map((start) => start.type)).toEqual(expect.arrayContaining(["situation-gravity-well", "situation-living-snow", "situation-mysterious-labyrinth", "situation-geomagnetic-storm"]))
	})

	it("charges the investigate upkeep each month and enters the first stage event of the labyrinth", () => {
		const state = fresh()
		const target = colonyOf(state)
		const energy = state.stockpiles[empire]!.resources.energy
		const started = SITUATION.start({ state, type: "situation-mysterious-labyrinth", empire, target })
		expect(started.approach).toBe("investigate")
		expect(started.flags).toContain("locked")
		months(state, 1)
		expect(state.stockpiles[empire]!.resources.energy).toBeLessThan(energy)
		expect(started.progress).not.toBe(50)
	})

	it("applies stage modifiers to the target colony only and drops them when the colony changes owner", () => {
		const state = fresh()
		const target = colonyOf(state)
		const other = state.colonies.find((colony) => colony.id !== target && colony.empire !== empire)!
		const started = SITUATION.start({ state, type: "situation-geomagnetic-storm", empire, target })
		const before = MODIFIERS.of({ state, scope: { kind: "colony", colony: target } })["job-output:worker"] ?? 0
		expect(before).toBeLessThan(0)
		expect(MODIFIERS.of({ state, scope: { kind: "colony", colony: other.id } })["job-output:worker"] ?? 0).toBe(0)
		state.colonies[target]!.empire = other.empire
		SITUATION.month({ state })
		expect(state.situations.active.includes(started)).toBe(false)
		expect(state.situations.records.at(-1)!.outcome).toBe("abort")
	})

	it("progresses terravore by 1000 over six months per planet size and mercenary dividends by one month", () => {
		const state = fresh()
		const target = colonyOf(state)
		const terravore = SITUATION.start({ state, type: "situation-terravore-consume-planet", empire, target })
		const size = state.worlds.bodies.size[state.colonies[target]!.body]!
		const delta = SITUATION.monthlyDelta({ row: SITUATION.row({ type: terravore.type }), native: SITUATION_NATIVES.of({ state, situation: terravore }) })
		expect(delta).toBeCloseTo(1000 / (6 * Math.max(1, size)), 6)
		const dividends = SITUATION.start({ state, type: "mercenary-dividends", empire, target: -1 })
		expect(SITUATION.monthlyDelta({ row: SITUATION.row({ type: dividends.type }), native: SITUATION_NATIVES.of({ state, situation: dividends }) })).toBe(1)
	})

	it("starts the relentless industrialists situation at 30 pollution once, then turns the next world into a tomb", () => {
		const state = fresh()
		const target = state.colonies.find((colony) => colony.empire === empire)!
		for (let year = 0; year < 30; year++) SITUATION_STARTS.polluted({ state, colony: target, empire })
		expect(state.situations.active.some((entry) => entry.type === "relentless-industrialists-situation")).toBe(true)
		state.situations.active = []
		state.situations.counters[target.id] = 30
		SITUATION_STARTS.polluted({ state, colony: target, empire })
		expect(state.worlds.bodies.classId[target.body]).toBe("tomb")
	})

	it("finds a gravity well site only on an owned black hole with a star fortress observatory", () => {
		const state = fresh()
		expect(SITUATION_STARTS.observatory({ state, empire })).toBe(-1)
		const system = state.galaxy.homes[empire]!
		state.worlds.systems.starClass[system] = "black-hole"
		const station = STARBASE_RECORDS.ensure({ state, system, empire })
		station.level = STARBASE_CATALOG.rankOf({ id: "star-fortress" })
		station.buildings.push("black-hole-observatory")
		expect(SITUATION_STARTS.observatory({ state, empire })).toBe(system)
	})

	it("rolls the colony-age starts from the table weight once per colony and starts them on the colony", () => {
		const state = fresh()
		const row = TABLES.situations().starts.find((start) => start.id === "situation-mysterious-labyrinth@on_colony_4_years_old")!
		const saved = row.weight
		row.weight = row.total
		try {
			const target = state.colonies.find((colony) => colony.empire === empire)!
			SITUATION_STARTS.month({ state })
			state.situations.seen[target.id] = state.day - 5 * 360
			SITUATION_STARTS.month({ state })
			const started = state.situations.active.filter((entry) => entry.type === "situation-mysterious-labyrinth")
			expect(started.some((entry) => entry.target === target.id && entry.empire === empire)).toBe(true)
			const again = state.situations.active.length
			SITUATION_STARTS.month({ state })
			expect(state.situations.active.length).toBe(again)
		} finally {
			row.weight = saved
		}
	})

	it("has a playable option in every mercenary payout event and pays out every roll without throwing", () => {
		const events = new Map(TABLES.situations().events.map((entry) => [entry.id, entry]))
		for (const id of ["enclave.2000", "enclave.2005", "enclave.2010", "enclave.2020", "enclave.2025"]) expect(events.get(id)!.options.length, id).toBeGreaterThan(0)
		const state = fresh()
		for (let id = 0; id < 600; id++) state.situations.records.push({ id: 100000 + id, type: "mercenary-dividends", empire, target: -1, start: state.day - 10, end: state.day, peak: 1, outcome: "complete" })
		expect(() => SITUATION_STARTS.month({ state })).not.toThrow()
	})
})
