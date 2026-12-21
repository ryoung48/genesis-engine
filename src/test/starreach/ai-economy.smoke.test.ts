import { afterAll, beforeAll, describe, expect, it } from "vitest"
import { AI_ECONOMY } from "@/model/starreach/ai/economy"
import { COLONY } from "@/model/starreach/colonies"
import type { Colony } from "@/model/starreach/colonies/types"
import type { DeficitResource } from "@/model/starreach/economy/types"
import { STARREACH_GENERATION } from "@/model/starreach/generation"
import { STATE } from "@/model/starreach/state"
import type { GameState } from "@/model/starreach/state/types"
import { TABLES } from "@/model/starreach/tables"
import { REGISTRY } from "@/model/starreach/tick/registry"
import { designate, freshColony } from "./ai-colony-fixture"
import { resetRegistry } from "./economy-fixture"

let base: ArrayBuffer

function fresh(designation = "urban-hub"): {
	state: GameState
	colony: Colony
} {
	return freshColony({ base, designation })
}

function starve({
	state,
	resource,
}: {
	state: GameState
	resource: DeficitResource
}): void {
	const stock = state.stockpiles[0]!
	stock.net[resource] = -10
	stock.resources[resource] = 0
	stock.deficits[resource] = true
}

describe("starreach ai economy", () => {
	beforeAll(() => {
		REGISTRY.installAll()
		base = STATE.serialize(
			STARREACH_GENERATION.create({ seed: "combat-1", shape: "spiral_2" }),
		)
	})
	afterAll(resetRegistry)

	it("prioritizes a population reward even without a deficit", () => {
		const { state, colony } = fresh()
		state.stockpiles[0]!.resources.energy = 1000
		state.worlds.deposits.blockers[colony.body] = [
			"failing-infrastructure",
			"decrepit-dwellings",
		]
		AI_ECONOMY.step({ state })
		expect(colony.queue[0]).toMatchObject({
			kind: "blocker",
			target: "decrepit-dwellings",
		})
		expect(state.stockpiles[0]!.resources.energy).toBe(700)
	})

	it("an energy deficit queues a generator district on the power world with room", () => {
		const { state, colony } = fresh("power-world")
		starve({ state, resource: "energy" })
		AI_ECONOMY.step({ state })
		expect(colony.queue.map((item) => [item.kind, item.target])).toEqual([
			["district", "generator"],
		])
	})

	it("a minerals deficit queues a mining district on the ore world", () => {
		const { state, colony } = fresh("ore-world")
		starve({ state, resource: "minerals" })
		state.stockpiles[0]!.resources.minerals = 1000
		AI_ECONOMY.step({ state })
		expect(colony.queue.map((item) => [item.kind, item.target])).toEqual([
			["district", "mining"],
		])
	})

	it("holds back while the planets budget holds no minerals", () => {
		const { state, colony } = fresh("power-world")
		starve({ state, resource: "energy" })
		state.stockpiles[0]!.resources.minerals = 1000
		state.stockpiles[0]!.budgetStarted = true
		AI_ECONOMY.step({ state })
		expect(colony.queue).toHaveLength(0)
	})

	it("with no free capacity it clears the cheapest clearable blocker", () => {
		const { state, colony } = fresh("power-world")
		const { deposits } = state.worlds
		deposits.generatorCap[colony.body] = 0
		deposits.miningCap[colony.body] = 0
		deposits.farmingCap[colony.body] = 0
		deposits.districtSlots[colony.body] = 0
		deposits.blockers[colony.body] = ["bomb-crater"]
		starve({ state, resource: "energy" })
		state.stockpiles[0]!.resources.energy = 100000
		AI_ECONOMY.step({ state })
		expect(colony.queue.map((item) => [item.kind, item.target])).toEqual([
			["blocker", "bomb-crater"],
		])
	})

	it("with no free capacity and no blocker it upgrades the capital when allowed", () => {
		const { state, colony } = fresh("power-world")
		const { deposits } = state.worlds
		deposits.generatorCap[colony.body] = 0
		deposits.miningCap[colony.body] = 0
		deposits.farmingCap[colony.body] = 0
		deposits.districtSlots[colony.body] = 0
		colony.groups[0]!.count = 1500
		state.techs[0]!.push("planetary-government")
		starve({ state, resource: "energy" })
		AI_ECONOMY.step({ state })
		expect(colony.queue.map((item) => item.kind)).toEqual(["capital"])
	})

	it("a colony below the amenity target gets the amenity building with the most amenities, the no-tech luxury residence", () => {
		const { state, colony } = fresh()
		colony.stability.amenities = 0
		colony.stability.use = 600
		colony.groups[0]!.count = 20
		for (const resource of Object.keys(
			state.stockpiles[0]!.net,
		) as (keyof GameState["stockpiles"][number]["net"])[])
			state.stockpiles[0]!.net[resource] = 1000
		AI_ECONOMY.step({ state })
		expect(colony.queue.map((item) => [item.kind, item.target])).toEqual([
			["building", "luxury-residence"],
		])
	})

	it("a colony above the amenity target with no deficit is not given an amenity building", () => {
		const { state, colony } = fresh()
		colony.stability.amenities = 5000
		colony.stability.use = 600
		colony.groups[0]!.count = 20
		for (const resource of Object.keys(
			state.stockpiles[0]!.net,
		) as (keyof GameState["stockpiles"][number]["net"])[])
			state.stockpiles[0]!.net[resource] = 1000
		AI_ECONOMY.step({ state })
		const amenityBuildings = TABLES.economy()
			.buildings.filter(
				(row) =>
					row.amenities > 0 ||
					(row.jobs.entertainer ?? 0) > 0 ||
					(row.jobs.healthcare ?? 0) > 0,
			)
			.map((row) => row.id)
		expect(amenityBuildings).toContain("luxury-residence")
		expect(
			colony.queue.filter((item) => amenityBuildings.includes(item.target)),
		).toEqual([])
	})

	it("a colony whose entertainer jobs already sit open is not given another amenity building", () => {
		const { state, colony } = fresh()
		colony.stability.amenities = 0
		colony.stability.use = 600
		colony.report.capacity.entertainer = 1000
		colony.report.filled.entertainer = 100
		AI_ECONOMY.step({ state })
		expect(colony.queue.every((item) => item.target !== "holo-theatres")).toBe(
			true,
		)
	})

	describe("growth plan", () => {
		function planned({
			unmet,
			designation,
			slots,
		}: {
			unmet: string
			designation: string
			slots: number
		}): { state: GameState; colony: Colony } {
			const { state, colony } = fresh(designation)
			colony.districts.city = 1
			state.worlds.deposits.districtSlots[colony.body] = slots
			colony.zones["city-1"] = ""
			colony.zones["city-2"] = ""
			colony.report.unemployed = [400]
			const { net } = state.stockpiles[0]!
			for (const resource of [
				"alloys",
				"physics",
				"society",
				"engineering",
				"unity",
				"minerals",
				"energy",
				"food",
				"consumer-goods",
			] as const)
				net[resource] = 1000
			net[unmet as "physics"] = 0
			return { state, colony }
		}

		it("an unmet research target queues the lab world's research zone", () => {
			const { state, colony } = planned({
				unmet: "physics",
				designation: "lab-world",
				slots: 1,
			})
			AI_ECONOMY.step({ state })
			expect(colony.queue.map((item) => [item.kind, item.target])).toEqual([
				["zone", "research"],
			])
		})

		it("an unmet alloy target queues the smelter world's foundry zone", () => {
			const { state, colony } = planned({
				unmet: "alloys",
				designation: "smelter-world",
				slots: 1,
			})
			AI_ECONOMY.step({ state })
			expect(colony.queue.map((item) => [item.kind, item.target])).toEqual([
				["zone", "foundry"],
			])
		})

		it("once every plan target is met the growth order falls back to the lowest net", () => {
			const { state, colony } = planned({
				unmet: "food",
				designation: "farm-world",
				slots: 2,
			})
			state.stockpiles[0]!.net.food = -1
			state.stockpiles[0]!.resources.food = 100000
			AI_ECONOMY.step({ state })
			expect(colony.queue.map((item) => [item.kind, item.target])).toEqual([
				["district", "farming"],
			])
		})

		it("a second idle colony takes the next unmet target instead of repeating the first", () => {
			const { state, colony } = planned({
				unmet: "physics",
				designation: "lab-world",
				slots: 1,
			})
			state.stockpiles[0]!.net.alloys = 0
			state.stockpiles[0]!.net.physics = 1
			const { deposits } = state.worlds
			const body = colony.body + 1
			deposits.generatorCap[body] = 2
			deposits.miningCap[body] = 2
			deposits.farmingCap[body] = 2
			deposits.districtSlots[body] = 1
			deposits.blockers[body] = []
			const other = COLONY.found({ state, empire: 0, body, pops: 200 })
			other.stability.amenities = 5000
			other.districts.city = 1
			other.zones["city-1"] = ""
			other.zones["city-2"] = ""
			other.report.unemployed = [400]
			designate({ state, colony: other, designation: "smelter-world" })
			state.stockpiles[0]!.resources.minerals = 20000
			AI_ECONOMY.step({ state })
			const targets = [colony, other].map((item) => item.queue[0]?.target)
			expect(new Set(targets).size).toBe(2)
		})
	})
})
