import { afterAll, beforeAll, describe, expect, it } from "vitest"
import { TABLES } from "@/model/starreach/tables"
import { COLONY } from "@/model/starreach/colonies"
import { COMMANDS } from "@/model/starreach/commands"
import { ECONOMY } from "@/model/starreach/economy"
import { MODIFIERS } from "@/model/starreach/modifiers"
import { POPS } from "@/model/starreach/pops"
import type { GameState } from "@/model/starreach/state/types"
import { buildBase, clone, resetRegistry } from "./economy-fixture"

let base: ArrayBuffer

function pops(state: GameState, colony: number): number {
	return COLONY.totalPops({ groups: state.colonies[colony]!.groups })
}

describe("starreach pops", () => {
	beforeAll(() => {
		base = buildBase({ seed: "pops-a", withSources: true })
	})
	afterAll(resetRegistry)

	it("charges for manual resettlement and respects the moving species", () => {
		const state = clone(base)
		const source = state.colonies[0]!
		const target = state.colonies[1]!
		target.empire = 0
		state.governments[0]!.civics = []
		state.species[0]!.traits = ["nomadic"]
		source.groups = [{ speciesId: 0, stratum: "full", ethic: "", count: 500 }]
		const command = { kind: "resettle", empire: 0, source: 0, target: 1, group: 0, count: 100 } as const
		const cost = POPS.resettlementCost({ state, command })
		expect(cost).toEqual({ energy: 65, unity: 6.5 })
		const stock = state.stockpiles[0]!.resources
		stock.energy = 64
		stock.unity = 10
		expect(COMMANDS.apply({ state, command })).toEqual({ accepted: false, reason: "unaffordable" })
		stock.energy = 100
		const before = pops(state, 1)
		expect(COMMANDS.apply({ state, command })).toEqual({ accepted: true })
		expect(pops(state, 1)).toBe(before + 100)
		expect(pops(state, 0)).toBe(400)
		expect(stock.energy).toBe(35)
		expect(stock.unity).toBe(3.5)
	})

	it("jobs fill per group with that species' traits", () => {
		const state = clone(base)
		const founder = state.species[0]!
		state.species.push({ ...founder, traits: ["agrarian"] })
		const farmers = state.species.length - 1
		const colony = state.colonies[0]!
		colony.groups = [
			{ speciesId: 0, stratum: "full", ethic: "", count: 900 },
			{ speciesId: farmers, stratum: "full", ethic: "", count: 4300 },
		]
		POPS.ensureRights({ state, empire: 0, species: farmers })
		const { filled } = ECONOMY.fill({ colony, capacity: COLONY.capacity({ state, colony: 0 }) })
		expect(filled.farmer![1]).toBe(800)
		expect(filled.farmer![0]).toBe(0)
		const mods = MODIFIERS.of({ state, scope: { kind: "group", empire: 0, colony: 0, species: farmers, ethic: "" } }) as Record<string, number>
		expect(mods["job-output:farmer"]).toBeCloseTo(0.15, 6)
		const plain = MODIFIERS.of({ state, scope: { kind: "group", empire: 0, colony: 0, species: 0, ethic: "" } }) as Record<string, number>
		expect(plain["job-output:farmer"] ?? 0).toBe(0)
	})

	it("slaves fill only worker jobs and carry the slave modifiers", () => {
		const state = clone(base)
		const colony = state.colonies[0]!
		colony.groups = [
			{ speciesId: 0, stratum: "full", ethic: "", count: 2600 },
			{ speciesId: 0, stratum: "full", ethic: "", count: 3000 },
		]
		colony.groups[0]!.speciesId = 0
		POPS.ensureRights({ state, empire: 0, species: 0 })
		expect(COMMANDS.apply({ state, command: { kind: "set-citizenship", empire: 0, species: 0, citizenship: "slave" } }).accepted).toBe(true)
		expect(colony.groups.every((group) => group.stratum === "slave")).toBe(true)
		const { filled } = ECONOMY.fill({ colony, capacity: COLONY.capacity({ state, colony: 0 }) })
		for (const job of ["politician", "entertainer", "artisan", "metallurgist"]) {
			expect(filled[job]!.reduce((sum, value) => sum + value, 0), job).toBe(0)
		}
		expect(filled.farmer!.reduce((sum, value) => sum + value, 0)).toBe(800)
		const mods = MODIFIERS.of({ state, scope: { kind: "group", empire: 0, colony: 0, species: 0, ethic: "" } }) as Record<string, number>
		expect(mods["job-output:all"]).toBeCloseTo(0.1, 6)
		expect(mods.happiness).toBeCloseTo(-0.3, 6)
	})

	it("RESETTLE_UNEMPLOYED_BASE_RATE (10) unemployed pops resettle monthly from a planet to a colony with room", () => {
		const state = clone(base)
		const source = state.colonies[0]!
		source.groups[0]!.count = 8000
		const target = COLONY.found({ state, empire: 0, body: source.body, pops: 100 })
		target.capitalTier = 1
		target.districts = { city: 3, generator: 0, mining: 0, farming: 0 }
		target.zones["city-1"] = "trade"
		ECONOMY.month({ state })
		const idle = source.report.unemployed[0]!
		expect(idle).toBeGreaterThan(1000)
		const before = pops(state, 0)
		const targetBefore = pops(state, target.id)
		POPS.month({ state })
		const mods = COLONY.modifiers({ state, colony: source.id }) as Record<string, number | undefined>
		const rate = TABLES.rights().constants[0].resettleUnemployedBaseRate * (1 + (mods.migration ?? 0))
		expect(before - pops(state, 0)).toBeCloseTo(rate, 6)
		expect(pops(state, target.id)).toBeCloseTo(targetBefore + rate, 6)
	})

	it("robots assemble at 2 a month per filled roboticist job", () => {
		const state = clone(base)
		const colony = state.colonies[0]!
		colony.groups[0]!.count = 3000
		state.techs[0]!.push("robotic-workers")
		colony.buildings.push({ slot: "government", id: "robot-assembly-plant" })
		colony.report.filled.roboticist = 100
		POPS.month({ state })
		const robots = POPS.robotSpecies({ state, empire: 0 })
		expect(state.species[robots]!.archetype).toBe("robot")
		const group = colony.groups.find((entry) => entry.speciesId === robots)!
		expect(group.count).toBe(2)
		expect(group.stratum).toBe("servitude-worker")
		colony.buildings.push({ slot: "government", id: "robot-assembly-plant" })
		colony.report.filled.roboticist = 200
		POPS.month({ state })
		expect(group.count).toBe(6)
	})

	it("a normal purge removes 100 pops a month", () => {
		const state = clone(base)
		const colony = state.colonies[0]!
		COMMANDS.apply({ state, command: { kind: "set-citizenship", empire: 0, species: 0, citizenship: "undesirable" } })
		POPS.month({ state })
		expect(colony.groups[0]!.count).toBeCloseTo(5200 - 100, 6)
	})
})
