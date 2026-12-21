import { afterAll, beforeAll, describe, expect, it } from "vitest"
import { COLONY } from "@/model/starreach/colonies"
import { ZONES } from "@/model/starreach/colonies/zones"
import { COMMANDS } from "@/model/starreach/commands"
import type { Command } from "@/model/starreach/commands/types"
import { ECONOMY } from "@/model/starreach/economy"
import type { GameState } from "@/model/starreach/state/types"
import { buildBase, clone, resetRegistry } from "./economy-fixture"

let base: ArrayBuffer

function rich(): GameState {
	const state = clone(base)
	for (const key of Object.keys(state.stockpiles[0]!.resources)) {
		state.stockpiles[0]!.resources[key as "energy"] = 100000
	}
	return state
}

function fullCapital(): GameState {
	const state = rich()
	const colony = state.colonies[0]!
	colony.districts = { city: 5, generator: 3, mining: 4, farming: 4 }
	colony.zones = { government: "default", "city-1": "research-unity", "city-2": "industrial", minerals: "minerals", energy: "energy", food: "food" }
	colony.buildings = [
		{ slot: "city-2", id: "foundry-1" },
		{ slot: "city-2", id: "factory-1" },
		{ slot: "city-1", id: "research-lab-1" },
	]
	return state
}

function send(state: GameState, command: Command) {
	return COMMANDS.apply({ state, command })
}

function months(state: GameState, count: number): void {
	for (let i = 0; i < count; i++) ECONOMY.month({ state })
}

describe("starreach colonies", () => {
	beforeAll(() => {
		base = buildBase({ seed: "colony-a", withSources: false })
	})
	afterAll(resetRegistry)

	it("every district type draws on one slot pool that the capital tier does not enlarge", () => {
		const state = fullCapital()
		const colony = state.colonies[0]!
		state.worlds.deposits.districtSlots[colony.body] = 17
		colony.capitalTier = 0
		expect(COLONY.districtCap({ state, colony: 0, district: "city" })).toBe(6)
		colony.capitalTier = 1
		expect(COLONY.districtCap({ state, colony: 0, district: "city" })).toBe(6)
		expect(COLONY.freeSlots({ state, colony: 0 })).toBe(1)
		expect(send(state, { kind: "queue-district", empire: 0, colony: 0, district: "city" }).accepted).toBe(true)
		expect(send(state, { kind: "queue-district", empire: 0, colony: 0, district: "mining" })).toEqual({
			accepted: false,
			reason: "district-cap",
		})
		months(state, 17)
		expect(colony.districts.city).toBe(6)
		expect(COLONY.freeSlots({ state, colony: 0 })).toBe(0)
		expect(send(state, { kind: "queue-district", empire: 0, colony: 0, district: "city" })).toEqual({
			accepted: false,
			reason: "district-cap",
		})
	})

	it("capital promotion needs the capital building's own pop thresholds", () => {
		const state = rich()
		const colony = state.colonies[0]!
		expect([1, 2, 3].map((tier) => COLONY.tierRow(tier).promotionPops)).toEqual([1000, 2500, 5000])
		state.techs[0]!.push(...COLONY.tierRow(2).prerequisites)
		colony.groups[0]!.count = 2499
		expect(send(state, { kind: "upgrade-capital", empire: 0, colony: 0 })).toEqual({ accepted: false, reason: "capital-pops" })
		colony.groups[0]!.count = 2500
		expect(send(state, { kind: "upgrade-capital", empire: 0, colony: 0 }).accepted).toBe(true)
	})

	it("a blocker lowers the cap and a zone's jobs scale with its districts", () => {
		const state = rich()
		const colony = state.colonies[0]!
		const before = COLONY.districtCap({ state, colony: 0, district: "city" })
		state.worlds.deposits.districtSlots[colony.body]! -= 1
		expect(COLONY.districtCap({ state, colony: 0, district: "city" })).toBe(before - 1)
		colony.districts.mining = 2
		const two = COLONY.capacity({ state, colony: 0 }).miner
		colony.districts.mining = 4
		const four = COLONY.capacity({ state, colony: 0 }).miner
		expect(four).toBe(two * 2)
	})

	it("the start capital holds the research-unity and industrial zones, and research-unity pays researchers and bureaucrats per city district", () => {
		const state = rich()
		const colony = state.colonies[0]!
		expect([colony.zones["city-1"], colony.zones["city-2"]]).toEqual(["research-unity", "industrial"])
		const row = ZONES.row("research-unity")!
		expect(row.jobs).toEqual({ "researcher:physics": 20, "researcher:society": 20, "researcher:engineering": 20, bureaucrat: 40 })
		const held = COLONY.capacity({ state, colony: 0 })
		colony.zones["city-1"] = ""
		const emptied = COLONY.capacity({ state, colony: 0 })
		const city = colony.districts.city
		expect(held.bureaucrat - emptied.bureaucrat).toBe(40 * city)
		expect(held["researcher:physics"] - emptied["researcher:physics"]).toBe(20 * city)
	})

	it("zones and buildings obey slots, uniqueness and techs", () => {
		const state = fullCapital()
		const colony = state.colonies[0]!
		expect(send(state, { kind: "queue-zone", empire: 0, colony: 0, slot: "city-1", zone: "research-unity" })).toEqual({
			accepted: false,
			reason: "zone-duplicate",
		})
		const building = { kind: "queue-building", empire: 0, colony: 0, slot: "city-2", building: "foundry-1" } as const
		expect(send(state, building).accepted).toBe(true)
		expect(send(state, building)).toEqual({ accepted: false, reason: "building-slots-full" })
		state.techs[0] = state.techs[0]!.filter((tech) => tech !== "basic-industry")
		colony.queue = []
		colony.buildings = colony.buildings.filter((entry) => entry.slot !== "city-2")
		expect(send(state, building)).toEqual({ accepted: false, reason: "missing-tech" })
		colony.zones["city-2"] = ""
		colony.capitalTier = 0
		expect(send(state, { kind: "queue-zone", empire: 0, colony: 0, slot: "city-2", zone: "research" })).toEqual({
			accepted: false,
			reason: "slot-locked",
		})
	})

	it("a tier-2 building charges its strategic cost", () => {
		const state = fullCapital()
		state.techs[0]!.push("alloys-1")
		const before = state.stockpiles[0]!.resources["volatile-particulates"]
		const result = send(state, { kind: "upgrade-building", empire: 0, colony: 0, slot: "city-2", building: "foundry-2" })
		expect(result.accepted).toBe(true)
		expect(state.stockpiles[0]!.resources["volatile-particulates"]).toBe(before - 100)
		months(state, 17)
		expect(state.colonies[0]!.buildings.some((entry) => entry.id === "foundry-2")).toBe(true)
		expect(state.colonies[0]!.buildings.some((entry) => entry.id === "foundry-1")).toBe(false)
	})
})
