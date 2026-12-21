import { afterAll, beforeAll, describe, expect, it } from "vitest"
import { COLONY } from "@/model/starreach/colonies"
import { BLOCKERS } from "@/model/starreach/colonies/blockers"
import { QUEUE } from "@/model/starreach/colonies/queue"
import { COMMANDS } from "@/model/starreach/commands"
import type { Command } from "@/model/starreach/commands/types"
import { ECONOMY } from "@/model/starreach/economy"
import { DEPOSITS } from "@/model/starreach/generation/deposits"
import { ORIGIN_START } from "@/model/starreach/generation/origins"
import type { GameState } from "@/model/starreach/state/types"
import { TABLES } from "@/model/starreach/tables"
import { buildBase, clone, resetRegistry } from "./economy-fixture"

let base: ArrayBuffer

function withBlocker(blocker: string, capAdd: number): GameState {
	const state = clone(base)
	for (const key of Object.keys(state.stockpiles[0]!.resources)) {
		state.stockpiles[0]!.resources[key as "energy"] = 100000
	}
	const colony = state.colonies[0]!
	state.worlds.deposits.blockers[colony.body] = [blocker]
	state.worlds.deposits.districtSlots[colony.body] =
		DEPOSITS.slots({
			size: state.worlds.bodies.size[colony.body]!,
			blockers: [],
		}) + capAdd
	return state
}

function send(state: GameState, command: Command) {
	return COMMANDS.apply({ state, command })
}

const clear: Command = {
	kind: "clear-blocker",
	empire: 0,
	colony: 0,
	blockerIndex: 0,
}

describe("starreach blocker clearing", () => {
	beforeAll(() => {
		base = buildBase({ seed: "blockers-b", withSources: false })
	})
	afterAll(resetRegistry)

	it("places collapsed burrows and two failing infrastructure blockers on default hive homes", () => {
		const state = clone(base)
		const type = state.empireTypes[0]!
		type.kind = "hive"
		type.origin = "default"
		ORIGIN_START.applyWorld({ state, count: 1 })
		const body = ECONOMY.homeBody({ state, empire: 0 })
		expect(state.worlds.deposits.blockers[body]).toEqual([
			"collapsed-burrows",
			"failing-infrastructure",
			"failing-infrastructure",
		])
	})

	it.each(["decrepit-dwellings", "collapsed-burrows"])("grants one pop group when %s finishes clearing", (id) => {
		const state = withBlocker(id, -1)
		const colony = state.colonies[0]!
		const before = COLONY.totalPops(colony)
		expect(send(state, clear).accepted).toBe(true)
		for (let month = 0; month < 3; month++) QUEUE.advance({ state })
		expect(COLONY.totalPops(colony)).toBe(before)
		QUEUE.advance({ state })
		expect(COLONY.totalPops(colony)).toBe(before + 100)
		expect(state.worlds.deposits.blockers[colony.body]).toEqual([])
	})

	it("is rejected without the tech and accepted with it", () => {
		const state = withBlocker("chasm", -1)
		state.techs[0] = state.techs[0]!.filter((tech) => tech !== "deep-sinkhole")
		expect(send(state, clear)).toEqual({
			accepted: false,
			reason: "missing-tech",
		})
		state.techs[0]!.push("deep-sinkhole")
		expect(send(state, clear).accepted).toBe(true)
		expect(send(state, clear)).toEqual({
			accepted: false,
			reason: "already-queued",
		})
	})

	it("charges the cost, completes after its days, removes the blocker and restores the cap", () => {
		const state = withBlocker("bomb-crater", -1)
		const colony = state.colonies[0]!
		const resources = state.stockpiles[0]!.resources
		const cap = COLONY.districtCap({ state, colony: 0, district: "city" })
		const energy = resources.energy
		expect(send(state, clear).accepted).toBe(true)
		expect(resources.energy).toBe(energy - 800)
		expect(colony.queue[0]).toMatchObject({
			kind: "blocker",
			target: "bomb-crater",
			remaining: 270,
		})
		for (let i = 0; i < 8; i++) ECONOMY.month({ state })
		expect(state.worlds.deposits.blockers[colony.body]).toEqual(["bomb-crater"])
		expect(colony.queue).toHaveLength(1)
		ECONOMY.month({ state })
		expect(colony.queue).toHaveLength(0)
		expect(state.worlds.deposits.blockers[colony.body]).toEqual([])
		expect(COLONY.districtCap({ state, colony: 0, district: "city" })).toBe(
			cap + 1,
		)
	})

	it("rejects unaffordable, unknown and foreign clears", () => {
		const state = withBlocker("bomb-crater", -1)
		state.stockpiles[0]!.resources.energy = 10
		expect(send(state, clear)).toEqual({
			accepted: false,
			reason: "unaffordable",
		})
		state.stockpiles[0]!.resources.energy = 100000
		expect(send(state, { ...clear, blockerIndex: 1 })).toEqual({
			accepted: false,
			reason: "no-blocker",
		})
		expect(send(state, { ...clear, empire: 1 })).toEqual({
			accepted: false,
			reason: "not-owner",
		})
		expect(send(state, { ...clear, colony: state.colonies.length })).toEqual({
			accepted: false,
			reason: "unknown-colony",
		})
	})

	it("a two-district blocker restores two", () => {
		const state = withBlocker("ridge", -2)
		state.techs[0]!.push("mountain-range")
		const cap = COLONY.districtCap({ state, colony: 0, district: "city" })
		expect(send(state, clear).accepted).toBe(true)
		for (let i = 0; i < 9; i++) ECONOMY.month({ state })
		expect(COLONY.districtCap({ state, colony: 0, district: "city" })).toBe(
			cap + 2,
		)
	})

	it("a clamped cap is not restored past what it would have been without the blocker", () => {
		const state = withBlocker("ridge", 0)
		const colony = state.colonies[0]!
		state.worlds.deposits.blockers[colony.body] = [
			"ridge",
			"fire-vent",
			"bomb-crater",
		]
		state.worlds.bodies.size[colony.body] = 2
		state.worlds.deposits.districtSlots[colony.body] = 0
		expect(send(state, { ...clear, blockerIndex: 2 }).accepted).toBe(true)
		for (let i = 0; i < 9; i++) ECONOMY.month({ state })
		expect(state.worlds.deposits.blockers[colony.body]).toEqual([
			"ridge",
			"fire-vent",
		])
		expect(state.worlds.deposits.districtSlots[colony.body]).toBe(0)
	})

	it("rejects a non-clearable blocker and one blocked by a building", () => {
		const state = withBlocker("chasm", -1)
		const colony = state.colonies[0]!
		state.techs[0]!.push("deep-sinkhole")
		colony.buildings.push({ slot: "city-1", id: "ranger-lodge" })
		expect(send(state, clear)).toEqual({
			accepted: false,
			reason: "not-clearable",
		})
		colony.buildings.pop()
		const row = TABLES.blockers().blockers.find(
			(entry) => entry.id === "chasm",
		)!
		row.clearable = false
		try {
			expect(send(state, clear)).toEqual({
				accepted: false,
				reason: "not-clearable",
			})
		} finally {
			row.clearable = true
		}
		expect(send(state, clear).accepted).toBe(true)
	})

	it("completion draws a swap deposit from the blocker's swap types", () => {
		const state = withBlocker("bomb-crater", -1)
		const colony = state.colonies[0]!
		const row = TABLES.blockers().blockers.find(
			(entry) => entry.id === "bomb-crater",
		)!
		row.swapTypes = ["underwater-vent"]
		try {
			expect(send(state, clear).accepted).toBe(true)
			for (let i = 0; i < 9; i++) ECONOMY.month({ state })
		} finally {
			row.swapTypes = []
		}
		expect(state.worlds.deposits.deposits[colony.body]).toContain(
			"underwater-vent",
		)
		expect(state.worlds.deposits.blockers[colony.body]).toEqual([])
	})

	it("selects an eligible failing infrastructure replacement without repeating an existing deposit", () => {
		const blocker = "failing-infrastructure"
		const row = BLOCKERS.row(blocker)!
		expect(row.weightedSwap).toBe(true)
		const state = withBlocker(blocker, -1)
		const body = state.colonies[0]!.body
		const deposits = state.worlds.deposits.deposits
		deposits[body] = []
		BLOCKERS.remove({ state, body, blocker })
		expect(deposits[body]).toHaveLength(1)
		expect(row.swapTypes).toContain(deposits[body]![0])
		state.worlds.deposits.blockers[body] = [blocker]
		deposits[body] = [...row.swapTypes]
		BLOCKERS.remove({ state, body, blocker })
		expect(deposits[body]).toEqual(row.swapTypes)
	})

	it("swapAll draws a deposit whose potential holds, once, and adds its district cap", () => {
		const state = withBlocker("bomb-crater", -1)
		const colony = state.colonies[0]!
		const deposits = state.worlds.deposits
		deposits.deposits[colony.body] = deposits.deposits[colony.body]!.slice(0, 4)
		const before = [...deposits.deposits[colony.body]!]
		const caps =
			deposits.generatorCap[colony.body]! +
			deposits.miningCap[colony.body]! +
			deposits.farmingCap[colony.body]!
		expect(send(state, clear).accepted).toBe(true)
		for (let i = 0; i < 9; i++) ECONOMY.month({ state })
		const after = deposits.deposits[colony.body]!
		expect(after.length).toBe(before.length + 1)
		expect(before).not.toContain(after[after.length - 1])
		expect(
			deposits.generatorCap[colony.body]! +
				deposits.miningCap[colony.body]! +
				deposits.farmingCap[colony.body]!,
		).toBeGreaterThanOrEqual(caps)
	})
})
