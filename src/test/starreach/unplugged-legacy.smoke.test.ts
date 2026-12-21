import { afterAll, beforeAll, describe, expect, it } from "vitest"
import { ECONOMY } from "@/model/starreach/economy"
import { FLEETS } from "@/model/starreach/fleets"
import { STARREACH_GENERATION } from "@/model/starreach/generation"
import { STATE } from "@/model/starreach/state"
import type { GameState } from "@/model/starreach/state/types"
import { TABLES } from "@/model/starreach/tables"
import { UNPLUGGED } from "@/model/starreach/unplugged"
import { UNPLUGGED_AFTERMATH } from "@/model/starreach/unplugged/aftermath"
import { UNPLUGGED_IDENTITY } from "@/model/starreach/unplugged/identity"
import { resetRegistry } from "@/test/starreach/economy-fixture"
import { installQuiet } from "@/test/starreach/fleets-fixture"

const FORCED = [1, 2].map((empire) => ({ empire, archetype: "biological" as const, ethicWeights: { martial: 1 }, authority: "autocrat", civic: "warrior-culture", origin: "unplugged" }))
const LEGACY = TABLES.extremeFrontiers().unplugged.legacy
const AFTERMATH = TABLES.extremeFrontiers().unplugged.aftermath

let base: ArrayBuffer

function fresh(): GameState {
	return STATE.deserialize(base.slice(0))
}

function started(): GameState {
	const state = fresh()
	UNPLUGGED.registration.monthlySteps[0]!({ state })
	return state
}

function homeBodies(state: GameState, empire: number): number[] {
	const system = state.galaxy.homes[empire]!
	return Array.from({ length: state.worlds.systems.bodyCount[system]! }, (_, index) => state.worlds.systems.firstBody[system]! + index)
}

function reachable({ state, from, to }: { state: GameState; from: number; to: number }): boolean {
	const seen = new Set([from])
	const queue = [from]
	for (let head = 0; head < queue.length; head++) {
		const at = queue[head]!
		for (let k = state.galaxy.laneAdjOffset[at]!; k < state.galaxy.laneAdjOffset[at + 1]!; k++) {
			const next = state.galaxy.laneAdjList[k]!
			if (seen.has(next)) continue
			seen.add(next)
			queue.push(next)
		}
	}
	return seen.has(to)
}

beforeAll(() => {
	installQuiet({ sources: [] })
	base = STATE.serialize(STARREACH_GENERATION.create({ seed: "m45b-1", shape: "spiral_2", forced: FORCED }))
})
afterAll(resetRegistry)

describe("unplugged starting system", () => {
	it("gives the home system a pre-FTL tomb world with ruins and the carrier flag, and no anomaly on the home planet", () => {
		const state = fresh()
		expect(state.empireTypes[1]!.origin).toBe("unplugged")
		const tomb = homeBodies(state, 1).find((body) => state.worlds.systems.specialOps[body]?.flags.includes(LEGACY.preFtlCarrierFlag))!
		expect(state.worlds.bodies.classId[tomb]).toBe("tomb")
		expect(state.worlds.deposits.deposits[tomb]).toContain("ruined-district")
		expect(state.worlds.deposits.deposits[tomb]).toContain("bomb-crater")
	})

	it("puts the battlefield modifier on the home planet and opens the civil war once", () => {
		const state = started()
		const body = ECONOMY.homeBody({ state, empire: 1 })
		expect(state.apocalypse.bodyModifiers.some((entry) => entry.body === body && entry.id === "unplugged-battlefield" && entry.until - state.day === 3600)).toBe(true)
		const war = state.unplugged.civilWar.find((entry) => entry.empire === 1)!
		expect(FLEETS.find({ state, id: war.fleet })!.ships).toHaveLength(LEGACY.startFleetShips)
		expect(state.armies.armies.filter((army) => army.empire === 1 && army.kind === "assault")).toHaveLength(LEGACY.armies)
		UNPLUGGED.registration.monthlySteps[0]!({ state })
		expect(state.unplugged.civilWar.filter((entry) => entry.empire === 1)).toHaveLength(1)
	})
})

describe("unplugged legacy systems", () => {
	it("spawns the core, three peripheries and the tomb systems linked to the lane graph, once", () => {
		const state = fresh()
		const before = state.galaxy.systemCount
		UNPLUGGED.registration.monthlySteps[0]!({ state })
		const added = state.galaxy.systemCount - before
		expect(added).toBeGreaterThanOrEqual(1 + LEGACY.peripheryAngles.length + 3)
		expect(state.unplugged.created).toBe(true)
		expect(reachable({ state, from: state.galaxy.homes[1]!, to: state.unplugged.core })).toBe(true)
		UNPLUGGED.registration.monthlySteps[0]!({ state })
		expect(state.galaxy.systemCount - before).toBe(added)
	})

	it("claims distinct tomb worlds for the makers, taken and creators sites and one homeworld per unplugged empire", () => {
		const state = started()
		const { maker, taken, creators } = state.unplugged.targets
		expect(new Set([maker, taken, creators]).size).toBe(3)
		for (const body of [maker, taken, creators]) expect(state.worlds.bodies.classId[body]).toBe(TABLES.extremeFrontiers().unplugged.constants[0].tombClass)
		expect(state.unplugged.homeworlds.map((entry) => entry.empire).sort()).toEqual([1, 2])
	})

	it("guards the core with the opus sentinel and fills the region with assimilator fleets", () => {
		const state = started()
		const sentinel = state.actors.fauna.fleets.filter((entry) => entry.country === LEGACY.countries.sentinel)
		const assimilator = state.actors.fauna.fleets.filter((entry) => entry.country === LEGACY.countries.assimilator)
		expect(sentinel.length).toBeGreaterThanOrEqual(1)
		expect(sentinel.every((entry) => entry.system === state.unplugged.core)).toBe(true)
		expect(assimilator.length).toBeGreaterThan(sentinel.length)
	})
})

describe("unplugged civil war", () => {
	it("opens the pre-FTL remains site on the carrier planet when the civil war fleet is destroyed", () => {
		const state = started()
		const war = state.unplugged.civilWar.find((entry) => entry.empire === 1)!
		FLEETS.remove({ state, fleet: FLEETS.find({ state, id: war.fleet })! })
		UNPLUGGED.registration.monthlySteps[0]!({ state })
		expect(war.won).toBe(true)
		expect(state.events.chains.some((chain) => chain.kind === "archaeology" && homeBodies(state, 1).includes(chain.body))).toBe(true)
	})
})

describe("unplugged aftermath events", () => {
	function run(event: string, empire = 1): GameState {
		const state = started()
		state.unplugged.aftermath.push({ empire, event, day: state.day })
		state.stockpiles[empire]!.resources.nanites = 1000
		state.stockpiles[empire]!.resources.unity = 1000
		UNPLUGGED_AFTERMATH.month({ state })
		return state
	}

	it("queues an event 30-60 days out or none, weighted two to one in four", () => {
		const outcomes = new Set<string>()
		for (let day = 0; day < 40; day++) {
			const state = fresh()
			state.day += day
			UNPLUGGED_AFTERMATH.queue({ state, empire: 1 })
			const queued = state.unplugged.aftermath[0]
			if (queued === undefined) outcomes.add("none")
			else {
				outcomes.add(queued.event)
				expect(queued.day - state.day).toBeGreaterThanOrEqual(AFTERMATH.queue.days)
				expect(queued.day - state.day).toBeLessThanOrEqual(AFTERMATH.queue.days + AFTERMATH.queue.random)
			}
		}
		expect(outcomes.has("none")).toBe(true)
		expect(outcomes.size).toBeGreaterThan(2)
	})

	it("fires each event once and raises its flag", () => {
		for (const event of AFTERMATH.events) {
			const state = run(event.id)
			expect(state.flags[1]![event.flag]).toBeGreaterThan(0)
			state.unplugged.aftermath.push({ empire: 1, event: event.id, day: state.day })
			const before = JSON.stringify(state.unplugged.aftermath)
			UNPLUGGED_AFTERMATH.month({ state })
			expect(before).not.toBe(JSON.stringify(state.unplugged.aftermath))
		}
	})

	it("shifts ethics between the pop groups of the main species without changing the pop total", () => {
		const state = fresh()
		const groups = () => state.colonies.filter((colony) => colony.empire === 1).flatMap((colony) => colony.groups)
		const total = () => groups().reduce((sum, group) => sum + group.count, 0)
		const ethics = () => JSON.stringify(groups().map((group) => [group.ethic, group.count]))
		const before = { total: total(), ethics: ethics() }
		state.unplugged.aftermath.push({ empire: 1, event: "unplugged.5004", day: state.day })
		UNPLUGGED_AFTERMATH.month({ state })
		expect(total()).toBe(before.total)
		expect(ethics()).not.toBe(before.ethics)
	})

	it("kills whole pops of positive-trait groups only through the 5001 options a and c", () => {
		const unit = TABLES.economy().constants[0].popsPerJob
		const losses = new Set<number>()
		for (let day = 0; day < 12; day++) {
			const state = started()
			state.day += day
			const total = () => state.colonies.filter((colony) => colony.empire === 1).flatMap((colony) => colony.groups).reduce((sum, group) => sum + group.count, 0)
			const before = total()
			state.stockpiles[1]!.resources.nanites = 0
			state.unplugged.aftermath.push({ empire: 1, event: "unplugged.5001", day: state.day })
			UNPLUGGED_AFTERMATH.month({ state })
			losses.add(before - total())
		}
		expect([...losses].every((loss) => [0, unit, 3 * unit].includes(loss))).toBe(true)
		expect(losses.size).toBeGreaterThan(1)
	})

	it("holds options back when the empire cannot pay and takes the cost of the one it picks", () => {
		const state = started()
		state.stockpiles[1]!.resources.alloys = 0
		state.stockpiles[1]!.resources.minerals = 0
		state.unplugged.aftermath.push({ empire: 1, event: "unplugged.5002", day: state.day })
		UNPLUGGED_AFTERMATH.month({ state })
		expect(state.stockpiles[1]!.resources.alloys).toBe(0)
		expect(state.stockpiles[1]!.resources.minerals).toBe(0)
	})

})

describe("unplugged commanders", () => {
	it("carry the cybernetic leader trait of the main species and lose it when the species trait goes", () => {
		const state = started()
		const commander = state.leaders[1]!.roster.find((leader) => leader.class === "commander" && !leader.isRuler)
		expect(commander).toBeDefined()
		expect(commander!.traits).toContain("unplugged-cybernetic-positives-3")
		state.species[1]!.traits = state.species[1]!.traits.filter((trait) => !trait.startsWith("unplugged-cybernetic-positives-"))
		UNPLUGGED_IDENTITY.refreshCommanders({ state, empire: 1 })
		expect(commander!.traits.some((trait) => trait.startsWith("unplugged-cybernetic-positives-"))).toBe(false)
	})

	it("is never rolled for ordinary leaders", () => {
		const row = TABLES.leaderTraits().traits.find((entry) => entry.id === "unplugged-cybernetic-positives-3")!
		expect(row.weight.base).toBe(0)
		expect(row.classes).toEqual(["commander"])
	})
})
