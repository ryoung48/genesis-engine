import { mkdirSync, writeFileSync } from "node:fs"
import { afterAll, afterEach, beforeEach, describe, expect, it } from "vitest"
import { GRAPH } from "@/model/shared/graph"
import { AI_CLAIMS } from "@/model/starreach/ai/claims"
import { CLAIMS } from "@/model/starreach/claims"
import { COMMANDS } from "@/model/starreach/commands"
import { RESOURCE_STOCK } from "@/model/starreach/economy/resources"
import type { GameState } from "@/model/starreach/state/types"
import { TICK } from "@/model/starreach/tick"
import { REGISTRY } from "@/model/starreach/tick/registry"
import { quietGame } from "@/test/starreach/fleets-fixture"

const SEED = "claims-1"
const UNBOUNDED = Number.MAX_SAFE_INTEGER
const OBSERVED: Record<string, number | string> = {}

type Distances = { state: GameState; empire: number }

function distances({ state, empire }: Distances): Int32Array {
	const { galaxy } = state
	const sources: number[] = []
	galaxy.systemOwner.forEach((owner, system) => {
		if (owner === empire) sources.push(system)
	})
	return GRAPH.bfs({ graph: { adjOffset: galaxy.laneAdjOffset, adjList: galaxy.laneAdjList }, sources, maxHops: UNBOUNDED }).dist
}

function systemAt({ state, empire, jumps }: Distances & { jumps: number }): number {
	const dist = distances({ state, empire })
	for (let system = 0; system < state.galaxy.systemCount; system++) {
		if (dist[system] === jumps && state.galaxy.systemOwner[system] === -1) return system
	}
	throw new Error(`no free system ${jumps} jumps out`)
}

function give({ state, system, owner, colonized }: { state: GameState; system: number; owner: number; colonized: boolean }): void {
	state.galaxy.systemOwner[system] = owner
	if (!colonized) return
	const template = state.colonies.find((colony) => colony.empire === owner)!
	state.colonies.push({ ...structuredClone(template), id: state.colonies.length, system })
}

function fund({ state, empire, amount }: { state: GameState; empire: number; amount: number }): void {
	state.stockpiles[empire]!.resources.influence = amount
}

function claim({ state, system }: { state: GameState; system: number }): ReturnType<typeof COMMANDS.apply> {
	return COMMANDS.apply({ state, command: { kind: "claim-system", empire: 0, system } })
}

describe("influence and claims", () => {
	let state: GameState

	beforeEach(() => {
		state = quietGame({ seed: SEED, sources: [] })
		state.governments[0]!.civics = []
		state.policies[0]!.held = {}
	})

	afterEach(() => {
		CLAIMS.setOffensiveRule({ rule: () => false })
		REGISTRY.install({ domains: [] })
	})

	afterAll(() => {
		mkdirSync("stats/starreach", { recursive: true })
		writeFileSync("stats/starreach/influence-unit.json", JSON.stringify(OBSERVED, null, 2))
	})

	it("charges 125 for a colonized system 2 jumps away and doubles it for an attacker at war", () => {
		const target = systemAt({ state, empire: 0, jumps: 2 })
		give({ state, system: target, owner: 1, colonized: true })
		expect(CLAIMS.cost({ state, empire: 0, system: target })).toBe(125)
		CLAIMS.setOffensiveRule({ rule: ({ attacker, defender }) => attacker === 0 && defender === 1 })
		expect(CLAIMS.cost({ state, empire: 0, system: target })).toBe(250)
		CLAIMS.setOffensiveRule({ rule: () => false })
		fund({ state, empire: 0, amount: 500 })
		expect(claim({ state, system: target }).accepted).toBe(true)
		expect(state.stockpiles[0]!.resources.influence).toBe(375)
		expect(state.claims).toEqual([{ claimant: 0, system: target, owner: 1, day: state.day, cost: 125 }])
		OBSERVED.colonizedTwoJumps = 125
	})

	it("prices an uncolonized system without the colony term, and never above the cap", () => {
		const near = systemAt({ state, empire: 0, jumps: 1 })
		give({ state, system: near, owner: 1, colonized: false })
		expect(CLAIMS.cost({ state, empire: 0, system: near })).toBe(75)
		CLAIMS.setOffensiveRule({ rule: () => true })
		const dist = distances({ state, empire: 0 })
		let farthest = 0
		for (let system = 0; system < state.galaxy.systemCount; system++) {
			if (dist[system]! > dist[farthest]!) farthest = system
		}
		give({ state, system: farthest, owner: 1, colonized: true })
		const uncapped = (CLAIMS.CLAIM_COST_BASE + CLAIMS.CLAIM_COST_COLONY + CLAIMS.CLAIM_COST_DISTANCE * dist[farthest]!) * 2
		expect(uncapped).toBeGreaterThan(CLAIMS.CLAIM_COST_MAX)
		expect(CLAIMS.cost({ state, empire: 0, system: farthest })).toBe(CLAIMS.CLAIM_COST_MAX)
		OBSERVED.farthestJumps = dist[farthest]!
		OBSERVED.farthestUncappedCost = uncapped
	})

	it("rejects claims that are unaffordable, duplicated, on unowned or own systems, or malformed", () => {
		const target = systemAt({ state, empire: 0, jumps: 1 })
		give({ state, system: target, owner: 1, colonized: false })
		fund({ state, empire: 0, amount: 74 })
		expect(claim({ state, system: target })).toEqual({ accepted: false, reason: "unaffordable" })
		fund({ state, empire: 0, amount: 75 })
		expect(claim({ state, system: target }).accepted).toBe(true)
		expect(state.stockpiles[0]!.resources.influence).toBe(0)
		fund({ state, empire: 0, amount: 1000 })
		expect(claim({ state, system: target })).toEqual({ accepted: false, reason: "already-claimed" })
		expect(claim({ state, system: systemAt({ state, empire: 0, jumps: 3 }) })).toEqual({ accepted: false, reason: "system-unowned" })
		expect(claim({ state, system: state.galaxy.homes[0]! })).toEqual({ accepted: false, reason: "system-own" })
		expect(claim({ state, system: -1 })).toEqual({ accepted: false, reason: "unknown-system" })
		expect(COMMANDS.apply({ state, command: { kind: "claim-system", empire: 99, system: target } })).toEqual({ accepted: false, reason: "invalid-empire" })
		expect(state.claims.length).toBe(1)
		expect(state.stockpiles[0]!.resources.influence).toBe(1000)
	})

	it("accrues the base income monthly and stops at the cap", () => {
		fund({ state, empire: 0, amount: 100 })
		TICK.advance({ state, days: TICK.DAYS_PER_MONTH })
		const gained = state.stockpiles[0]!.resources.influence - 100
		expect(gained).toBeGreaterThanOrEqual(3)
		expect(state.stockpiles[0]!.net.influence).toBeCloseTo(gained, 9)
		fund({ state, empire: 0, amount: RESOURCE_STOCK.INFLUENCE_CAP - 1 })
		TICK.advance({ state, days: TICK.DAYS_PER_MONTH })
		expect(state.stockpiles[0]!.resources.influence).toBe(1000)
		TICK.advance({ state, days: TICK.DAYS_PER_MONTH * 3 })
		expect(state.stockpiles[0]!.resources.influence).toBe(1000)
		OBSERVED.monthlyBaseIncome = gained
	})

	it("drops claims when the system changes owner or the two empires make peace", () => {
		const first = systemAt({ state, empire: 0, jumps: 1 })
		const second = systemAt({ state, empire: 0, jumps: 2 })
		const third = systemAt({ state, empire: 0, jumps: 3 })
		give({ state, system: first, owner: 1, colonized: false })
		give({ state, system: second, owner: 1, colonized: false })
		give({ state, system: third, owner: 2, colonized: false })
		fund({ state, empire: 0, amount: 1000 })
		for (const system of [first, second, third]) expect(claim({ state, system }).accepted).toBe(true)
		expect(CLAIMS.held({ state, empire: 0 }).length).toBe(3)
		expect(CLAIMS.against({ state, empire: 1 }).length).toBe(2)
		state.galaxy.systemOwner[first] = 2
		expect(CLAIMS.has({ state, empire: 0, system: first })).toBe(false)
		expect(CLAIMS.held({ state, empire: 0 }).length).toBe(2)
		TICK.advance({ state, days: TICK.DAYS_PER_MONTH })
		expect(state.claims.length).toBe(2)
		CLAIMS.clearBetween({ state, a: 1, b: 0 })
		expect(CLAIMS.held({ state, empire: 0 }).map((entry) => entry.system)).toEqual([third])
	})

	it("lets the war AI claim a target's systems within 2 jumps, colonized first, at most 3, while influence lasts", () => {
		const dist = distances({ state, empire: 0 })
		const free = (jumps: number): number[] => {
			const found: number[] = []
			for (let system = 0; system < state.galaxy.systemCount; system++) if (dist[system] === jumps && state.galaxy.systemOwner[system] === -1) found.push(system)
			return found
		}
		const [near, nearer, nearest] = free(1)
		const [far] = free(2)
		const [beyond] = free(3)
		give({ state, system: near!, owner: 1, colonized: false })
		give({ state, system: nearer!, owner: 1, colonized: false })
		give({ state, system: nearest!, owner: 1, colonized: false })
		give({ state, system: far!, owner: 1, colonized: true })
		give({ state, system: beyond!, owner: 1, colonized: true })
		fund({ state, empire: 0, amount: 1000 })
		AI_CLAIMS.prepare({ state, empire: 0, target: 1 })
		expect(CLAIMS.held({ state, empire: 0 }).map((entry) => entry.system)).toEqual([far])
		for (let month = 0; month < 5; month++) AI_CLAIMS.prepare({ state, empire: 0, target: 1 })
		const held = CLAIMS.held({ state, empire: 0 })
		expect(held.length).toBe(AI_CLAIMS.AI_CLAIMS_PER_WAR)
		expect(held.some((entry) => entry.system === beyond)).toBe(false)
		fund({ state, empire: 0, amount: 0 })
		state.claims = state.claims.slice(0, 1)
		AI_CLAIMS.prepare({ state, empire: 0, target: 1 })
		expect(state.claims.length).toBe(1)
		OBSERVED.aiClaimsHeld = held.length
	})
})
