import { beforeAll, describe, expect, it } from "vitest"
import { DISTANT_STARS } from "@/model/starreach/distant-stars"
import { defaultEmpire } from "@/test/starreach/economy-fixture"
import type { Chain } from "@/model/starreach/events/types"
import { STARREACH_GENERATION } from "@/model/starreach/generation"
import { LCLUSTER } from "@/model/starreach/lcluster"
import type { GameState } from "@/model/starreach/state/types"
import { TABLES } from "@/model/starreach/tables"
import { TICK } from "@/model/starreach/tick"
import { REGISTRY } from "@/model/starreach/tick/registry"

const TABLE = TABLES.distantStars()
const SPECIAL = TABLES.specialSystems()
const SEEDS = ["m25-a", "m25-b", "m25-c"]
const MAX_GATES = 10
const CLUSTER_SIZE = 9
const states = new Map<string, GameState>()

function fresh(seed: string): GameState {
	return STARREACH_GENERATION.create({ seed, shape: "spiral_2" })
}

function projectChain(state: GameState, empire: number, template: string): Chain {
	return { id: 9000, kind: "project", template, empire, other: -1, system: state.galaxy.homes[empire]!, body: -1, level: 1, phase: "awaiting", step: 0, stages: 1, difficulties: [], progress: 0, timer: 0, clues: 0, leader: -1, ship: -1, stance: "", lines: [], rewards: [] }
}

function neighborsOf(state: GameState, system: number): number[] {
	const { laneAdjOffset, laneAdjList } = state.galaxy
	return [...laneAdjList.slice(laneAdjOffset[system]!, laneAdjOffset[system + 1]!)]
}

beforeAll(() => {
	REGISTRY.installAll()
	for (const seed of SEEDS) states.set(seed, fresh(seed))
}, 300_000)

describe("distant-stars table", () => {
	it("cites the file odds and counters", () => {
		const constants = TABLE.constants[0]
		expect(constants.counterMax).toBe(7)
		expect(constants.openingDays).toBe(180)
		expect(constants.nexusDistance).toBe(550)
		expect(constants.popChance).toBeCloseTo(0.3, 6)
		expect(TABLE.outcomes.map((row) => [row.id, row.weight])).toEqual([["gray-tempest", 50], ["empty", 30], ["dragons", 30], ["gray-goo-empire", 30]])
		expect(TABLE.research.map((row) => [row.id, row.cost, row.costPerLevel])).toEqual([["lgate-activation", 6000, 0], ["lcluster-clue", 2000, 5000]])
		expect(TABLE.liquidation.map((row) => row.engineering)).toEqual([500, 1000, 1500, 2000, 2500, 3000, 3500])
	})

	it("ports the 47 special projects with their enabling events", () => {
		expect(TABLE.projects).toHaveLength(47)
		const events = new Set(TABLE.events.map((row) => row.id))
		const rows = new Map(TABLES.projects().projects.map((row) => [row.id, row]))
		for (const project of TABLE.projects) {
			expect(rows.get(project.id)?.story, project.id).toBe(true)
			for (const event of project.success) expect(events.has(event), `${project.id} ${event}`).toBe(true)
		}
	})

	it("links every cluster system to a template and a parent", () => {
		const templates = new Set(SPECIAL.templates.map((row) => row.id))
		const targets = new Set(TABLE.cluster.map((row) => row.target))
		for (const row of TABLE.cluster) {
			expect(templates.has(row.template), row.template).toBe(true)
			expect(row.parent === "" || targets.has(row.parent)).toBe(true)
		}
		for (const link of TABLE.links) expect(targets.has(link.a) && targets.has(link.b)).toBe(true)
		expect(TABLE.cluster).toHaveLength(CLUSTER_SIZE)
	})

	it("lists the gate rows with the file spacing rule", () => {
		const node = SPECIAL.spawns.find((row) => row.id === "lgate-node")!
		expect(node.maxInstances).toBe(9)
		expect(node.spaced).toBe(true)
		expect(SPECIAL.spawns.find((row) => row.id === "lgate-guaranteed")!.spawnChance).toBe(100)
	})
})

describe("L-gate placement", () => {
	it("places gates that never sit on neighboring systems", () => {
		for (const [seed, state] of states) {
			const gates = state.lcluster.gates
			expect(gates.length, seed).toBeGreaterThan(0)
			expect(gates.length, seed).toBeLessThanOrEqual(MAX_GATES)
			for (const gate of gates) for (const next of neighborsOf(state, gate)) expect(gates.includes(next), `${seed} ${gate}-${next}`).toBe(false)
		}
	})

	it("appends the L-cluster outside the galaxy, linked only to itself", () => {
		for (const [seed, state] of states) {
			const { nexus } = state.lcluster
			expect(nexus, seed).toBeGreaterThanOrEqual(state.galaxy.systemCount - CLUSTER_SIZE)
			const cluster = new Set(Array.from({ length: CLUSTER_SIZE }, (_, index) => state.galaxy.systemCount - CLUSTER_SIZE + index))
			for (const system of cluster) for (const next of neighborsOf(state, system)) expect(cluster.has(next), `${seed} ${system}-${next}`).toBe(true)
			expect(cluster.has(state.galaxy.homes[0]!)).toBe(false)
		}
	})
})

describe("L-cluster opening", () => {
	function opened(seed: string, outcome: GameState["lcluster"]["outcome"]): { state: GameState; empire: number } {
		const state = fresh(seed)
		const empire = defaultEmpire({ state, kind: "regular" })
		state.lcluster.outcome = outcome
		const gate = state.lcluster.gates[0]!
		state.galaxy.systemOwner[gate] = empire
		LCLUSTER.open({ state, empire })
		return { state, empire }
	}

	it("opens the nexus to the opener's gate and activates every gate for crisis outcomes", () => {
		const { state, empire } = opened("m25-a", "dragons")
		expect(state.lcluster.opener).toBe(empire)
		expect(state.lcluster.hooks).toContain("lcluster-dragons")
		expect(state.lcluster.activated).toContain(state.lcluster.nexus)
		expect(state.lcluster.activated.length).toBe(state.lcluster.gates.length + 1)
		expect(state.actors.bypasses.filter((entry) => entry.kind === "lgate")).toHaveLength(state.lcluster.gates.length)
	})

	it("hands the gray tempest to M52 as a hook", () => {
		const { state } = opened("m25-b", "gray-tempest")
		expect(state.lcluster.hooks).toEqual(["gray-tempest"])
	})

	it("trickles the remaining gates in when the cluster is empty", () => {
		const { state } = opened("m25-c", "empty")
		const first = state.lcluster.activated.length
		expect(state.lcluster.nextGateDay).toBeGreaterThanOrEqual(TABLE.constants[0].gateDelayDays)
		TICK.advance({ state, days: TABLE.constants[0].gateDelayDays + TABLE.constants[0].gateDelayRandomDays + 30 })
		expect(state.lcluster.activated.length).toBeGreaterThan(first)
	})

	it("counts clues once the first gate is encountered and stops at the counter", () => {
		const state = fresh("m25-a")
		const empire = defaultEmpire({ state, kind: "regular" })
		LCLUSTER.addClue({ state, empire })
		expect(state.lcluster.empires[empire]!.clues).toBe(0)
		state.lcluster.empires[empire]!.encountered = true
		state.lcluster.empires[empire]!.stage = "running"
		for (let clue = 0; clue < TABLE.constants[0].counterMax + 2; clue++) LCLUSTER.addClue({ state, empire })
		expect(state.lcluster.empires[empire]).toMatchObject({ clues: 7, stage: "complete" })
	})
})

describe("distant-stars projects", () => {
	it("gives a clue from the gateway-interference project", () => {
		const state = fresh("m25-a")
		const empire = defaultEmpire({ state, kind: "regular" })
		state.lcluster.empires[empire]!.encountered = true
		state.lcluster.empires[empire]!.stage = "running"
		DISTANT_STARS.resolved({ state, chain: projectChain(state, empire, "gateway-interference") })
		expect(state.lcluster.empires[empire]!.clues).toBe(1)
	})

	it("applies the file modifier from the superflare project", () => {
		const state = fresh("m25-a")
		const empire = defaultEmpire({ state, kind: "regular" })
		DISTANT_STARS.resolved({ state, chain: projectChain(state, empire, "superflare") })
		expect(state.events.modifiers.length).toBeGreaterThan(0)
	})
})
