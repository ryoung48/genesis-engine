import { mkdirSync, writeFileSync } from "node:fs"
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest"
import { GRAPH } from "@/model/shared/graph"
import { AI_SECTORS } from "@/model/starreach/ai/sectors"
import { COLONY } from "@/model/starreach/colonies"
import { COMMANDS } from "@/model/starreach/commands"
import { CONDITIONS } from "@/model/starreach/conditions"
import { STARREACH_GENERATION } from "@/model/starreach/generation"
import { LEADERS } from "@/model/starreach/leaders"
import { MODIFIERS } from "@/model/starreach/modifiers"
import { SECTORS } from "@/model/starreach/sectors"
import { DECISIONS } from "@/model/starreach/sectors/decisions"
import { COLONY_CONTEXT } from "@/model/starreach/sectors/context"
import { SECTOR_RECORDS } from "@/model/starreach/sectors/records"
import { STABILITY } from "@/model/starreach/stability"
import { STATE } from "@/model/starreach/state"
import type { GameState } from "@/model/starreach/state/types"
import { TABLES } from "@/model/starreach/tables"
import { REGISTRY } from "@/model/starreach/tick/registry"
import type { DomainRegistration } from "@/model/starreach/tick/registry/types"
import { resetRegistry } from "@/test/starreach/economy-fixture"

const SEED = "sectors-1"
const STATS: Record<string, unknown> = {}
const DAYS_PER_YEAR = 360
const DESIGNATIONS = TABLES.designations().designations

let base: ArrayBuffer

function installQuiet(): void {
	REGISTRY.install({ domains: Object.values(REGISTRY.REGISTRATIONS).map((domain): DomainRegistration => ({ ...domain, aiSteps: [] })) })
}

function game(): GameState {
	return STATE.deserialize(base.slice(0))
}

function regularEmpire(state: GameState): number {
	return state.colonies.findIndex((colony) => COLONY_CONTEXT.of({ state, colony }).empire.authorityKind === "regular")
}

function bodyIn(state: GameState, system: number): number {
	return state.worlds.systems.firstBody[system]!
}

function graphOf(state: GameState) {
	return { adjOffset: state.galaxy.laneAdjOffset, adjList: state.galaxy.laneAdjList }
}

function settle(state: GameState, empire: number, body: number, pops: number) {
	const colony = COLONY.found({ state, empire, body, pops })
	SECTORS.month({ state })
	return colony
}

function shape(state: GameState, colony: number, districts: { mining?: number; farming?: number; generator?: number; city?: number }, caps: { mining: number; farming: number; generator: number }): void {
	const entry = state.colonies[colony]!
	entry.districts = { city: districts.city ?? 0, generator: districts.generator ?? 0, mining: districts.mining ?? 0, farming: districts.farming ?? 0 }
	state.worlds.deposits.miningCap[entry.body] = caps.mining
	state.worlds.deposits.farmingCap[entry.body] = caps.farming
	state.worlds.deposits.generatorCap[entry.body] = caps.generator
	state.worlds.deposits.districtSlots[entry.body] = entry.districts.city + caps.mining + caps.farming + caps.generator
	state.worlds.bodies.size[entry.body] = 10
	state.worlds.features.features[entry.body] = []
	entry.zones = { government: "default", "city-1": "", "city-2": "", minerals: "", energy: "", food: "" }
	entry.buildings = []
}

function designationOf(state: GameState, colony: number): string {
	return state.sectors.colonies[colony]!.designation
}

function farFrom(state: GameState, empire: number, hops: number): number {
	const home = state.galaxy.homes[empire]!
	const { dist } = GRAPH.bfs({ graph: graphOf(state), sources: [home], maxHops: 12 })
	for (let system = 0; system < state.galaxy.systemCount; system++) {
		if (dist[system] === hops && state.worlds.systems.bodyCount[system]! > 0) return system
	}
	throw new Error("no system at that distance")
}

function claimAround(state: GameState, empire: number, hops: number): void {
	const { dist } = GRAPH.bfs({ graph: graphOf(state), sources: [state.galaxy.homes[empire]!], maxHops: hops })
	for (let system = 0; system < state.galaxy.systemCount; system++) {
		if (dist[system]! >= 0 && state.galaxy.systemOwner[system]! < 0) state.galaxy.systemOwner[system] = empire
	}
}

beforeAll(() => {
	installQuiet()
	base = STATE.serialize(STARREACH_GENERATION.create({ seed: SEED, shape: "spiral_2" }))
})

afterEach(() => {
	installQuiet()
})

afterAll(() => {
	resetRegistry()
	mkdirSync("stats/starreach", { recursive: true })
	writeFileSync("stats/starreach/sectors-unit.json", JSON.stringify(STATS, null, 2))
})

describe("designations", () => {
	it("extracts designations in file order with a table score for sector types", () => {
		expect(DESIGNATIONS.length).toBeGreaterThanOrEqual(10)
		expect(DESIGNATIONS[0]!.id).toBe("urban-hub")
		expect(TABLES.sectorTypes().sectorTypes.map((row) => row.systemScore)).toEqual([100, 1])
		STATS.designations = DESIGNATIONS.map((row) => ({ id: row.id, modifiers: row.modifiers.length, counts: row.weight.counts.length }))
	})

	it("gives a mining-majority colony the mining designation and its job bonus", () => {
		const state = game()
		const empire = regularEmpire(state)
		const colony = settle(state, empire, bodyIn(state, state.galaxy.homes[empire]!), 100)
		shape(state, colony.id, { mining: 4 }, { mining: 8, farming: 0, generator: 0 })
		SECTORS.month({ state })
		expect(designationOf(state, colony.id)).toBe("ore-world")
		expect(MODIFIERS.of({ state, scope: { kind: "colony", colony: colony.id } })["job-output:miner"]).toBeCloseTo(0.15, 9)
		shape(state, colony.id, { farming: 12 }, { mining: 0, farming: 12, generator: 0 })
		SECTORS.month({ state })
		expect(designationOf(state, colony.id)).toBe("farm-world")
		shape(state, colony.id, { generator: 30 }, { mining: 0, farming: 0, generator: 30 })
		SECTORS.month({ state })
		expect(designationOf(state, colony.id)).toBe("power-world")
		STATS.byDistricts = { mining: "ore-world", farming: "farm-world", generator: "power-world" }
	})

	it("keeps the current designation while weights stay close and breaks full ties by file order", () => {
		const state = game()
		const empire = regularEmpire(state)
		const colony = settle(state, empire, bodyIn(state, state.galaxy.homes[empire]!), 100)
		shape(state, colony.id, {}, { mining: 0, farming: 0, generator: 0 })
		SECTORS.month({ state })
		expect(designationOf(state, colony.id)).toBe("urban-hub")
		shape(state, colony.id, { mining: 4 }, { mining: 4, farming: 0, generator: 0 })
		SECTORS.month({ state })
		expect(designationOf(state, colony.id)).toBe("ore-world")
		shape(state, colony.id, { mining: 4, farming: 2 }, { mining: 4, farming: 8, generator: 0 })
		SECTORS.month({ state })
		expect(designationOf(state, colony.id)).toBe("ore-world")
		shape(state, colony.id, { mining: 4, farming: 2 }, { mining: 4, farming: 20, generator: 0 })
		SECTORS.month({ state })
		expect(designationOf(state, colony.id)).toBe("farm-world")
	})

	it("penalises rural designations on planets above the rural size limit", () => {
		const state = game()
		const empire = regularEmpire(state)
		const colony = settle(state, empire, bodyIn(state, state.galaxy.homes[empire]!), 100)
		shape(state, colony.id, { mining: 4 }, { mining: 8, farming: 0, generator: 0 })
		SECTORS.month({ state })
		expect(designationOf(state, colony.id)).toBe("ore-world")
		state.worlds.bodies.size[colony.body] = 20
		SECTORS.month({ state })
		expect(designationOf(state, colony.id)).toBe("urban-hub")
	})

	it("gives every core capital its capital designation (nest for hives, core for machines, M50) and no other", () => {
		const state = game()
		const expected = { hive: "capital-nest", machine: "capital-core" }
		for (let empire = 0; empire < state.galaxy.homes.length - state.actors.records.length; empire++) {
			const capital = SECTOR_RECORDS.coreOf({ state, empire })!.capital
			const kind = COLONY_CONTEXT.empireOf({ state, empire }).authorityKind
			expect(designationOf(state, capital)).toBe(expected[kind as keyof typeof expected] ?? "capital-world")
		}
	})

	it("offers each designation only to the empire kinds its potential allows", () => {
		const state = game()
		const offered = new Map<string, Set<string>>()
		for (const colony of state.colonies) {
			const context = { ...COLONY_CONTEXT.of({ state, colony }), isCapital: false }
			const kind = context.empire.authorityKind
			const ids = offered.get(kind) ?? new Set<string>()
			for (const row of DESIGNATIONS) if (CONDITIONS.evaluate({ predicate: row.potential, context })) ids.add(row.id)
			offered.set(kind, ids)
		}
		for (const [kind, ids] of offered) {
			expect(ids.has("nest-hub")).toBe(kind === "hive")
			expect(ids.has("logic-seat")).toBe(kind === "machine")
			expect(ids.has("urban-hub")).toBe(kind === "regular" || kind === "megacorp")
			expect(ids.size).toBeGreaterThan(3)
		}
		STATS.offered = Object.fromEntries([...offered].map(([kind, ids]) => [kind, [...ids]]))
	})
})

describe("sectors", () => {
	it("starts every empire with one core sector holding its capital and owned systems", () => {
		const state = game()
		for (let empire = 0; empire < state.galaxy.homes.length - state.actors.records.length; empire++) {
			const sectors = state.sectors.list.filter((sector) => sector.empire === empire)
			expect(sectors).toHaveLength(1)
			expect(sectors[0]!.core).toBe(true)
			expect(sectors[0]!.capital).toBe(state.colonies.find((colony) => colony.empire === empire)!.id)
			expect(sectors[0]!.systems).toContain(state.galaxy.homes[empire]!)
		}
		const owned = Array.from(state.galaxy.systemOwner).filter((owner) => owner >= 0 && owner < state.galaxy.homes.length - state.actors.records.length).length
		expect(state.sectors.list.reduce((sum, sector) => sum + sector.systems.length, 0)).toBe(owned)
	})

	it("makes a tier-2 colony a sector capital and joins every owned system within 5 jumps that is nearer to it than to the core", () => {
		const state = game()
		const empire = regularEmpire(state)
		const home = state.galaxy.homes[empire]!
		claimAround(state, empire, 9)
		const system = farFrom(state, empire, 6)
		const colony = settle(state, empire, bodyIn(state, system), 100)
		expect(SECTOR_RECORDS.coreOf({ state, empire })!.systems).toContain(system)
		colony.capitalTier = SECTORS.SECTOR_CAPITAL_TIER
		SECTORS.month({ state })
		const sector = state.sectors.list.find((entry) => entry.capital === colony.id)!
		expect(sector.core).toBe(false)
		expect(sector.systems).toContain(system)
		const graph = graphOf(state)
		const fromSector = GRAPH.bfs({ graph, sources: [system], maxHops: 99 }).dist
		const fromCore = GRAPH.bfs({ graph, sources: [home], maxHops: 99 }).dist
		let joined = 0
		for (let owned = 0; owned < state.galaxy.systemCount; owned++) {
			if (state.galaxy.systemOwner[owned] !== empire) continue
			const near = fromSector[owned]! >= 0 && fromSector[owned]! <= SECTORS.SECTOR_JUMPS && fromSector[owned]! < fromCore[owned]!
			expect(sector.systems.includes(owned)).toBe(near)
			if (near) joined += 1
		}
		expect(joined).toBeGreaterThan(1)
		expect(state.sectors.systemSector[system]).toBe(sector.id)
		expect(state.sectors.systemSector[home]).toBe(SECTOR_RECORDS.coreOf({ state, empire })!.id)
		STATS.sectorCapital = { system, joined, coreSystems: SECTOR_RECORDS.coreOf({ state, empire })!.systems.length }
	})

	it("keeps a sector's id and governor while its capital stays, and drops it when the capital falls below tier 2", () => {
		const state = game()
		const empire = regularEmpire(state)
		claimAround(state, empire, 8)
		const colony = settle(state, empire, bodyIn(state, farFrom(state, empire, 5)), 100)
		colony.capitalTier = SECTORS.SECTOR_CAPITAL_TIER
		SECTORS.month({ state })
		const id = state.sectors.list.find((entry) => entry.capital === colony.id)!.id
		SECTORS.month({ state })
		expect(state.sectors.list.find((entry) => entry.capital === colony.id)!.id).toBe(id)
		colony.capitalTier = 1
		SECTORS.month({ state })
		expect(state.sectors.list.some((entry) => entry.capital === colony.id)).toBe(false)
	})

	it("a governor's level effect reaches every colony in the sector and no other", () => {
		const state = game()
		const empire = regularEmpire(state)
		claimAround(state, empire, 8)
		const first = settle(state, empire, bodyIn(state, farFrom(state, empire, 5)), 100)
		first.capitalTier = SECTORS.SECTOR_CAPITAL_TIER
		SECTORS.month({ state })
		const sector = state.sectors.list.find((entry) => entry.capital === first.id)!
		const mate = settle(state, empire, bodyIn(state, sector.systems.find((candidate) => candidate !== first.system) ?? first.system), 100)
		const core = SECTOR_RECORDS.coreOf({ state, empire })!
		const read = (colony: number) => MODIFIERS.of({ state, scope: { kind: "colony", colony } })["job-output:all"] ?? 0
		const before = { first: read(first.id), mate: read(mate.id), capital: read(core.capital) }
		const roster = state.leaders[empire]!.roster
		const official = roster.find((leader) => leader.class === "official" && !leader.isRuler && !leader.isHeir)!
		official.traits = []
		official.level = 5
		const result = COMMANDS.apply({ state, command: { kind: "assign-leader", empire, leader: official.id, target: { kind: "sector", id: sector.id } } })
		expect(result).toEqual({ accepted: true })
		expect(read(first.id) - before.first).toBeCloseTo(0.05, 9)
		expect(read(mate.id) - before.mate).toBeCloseTo(0.05, 9)
		expect(read(core.capital) - before.capital).toBeCloseTo(-0.01, 9)
		official.level = 1
		expect(read(first.id) - before.first).toBeCloseTo(0.01, 9)
		const other = COMMANDS.apply({ state, command: { kind: "assign-leader", empire, leader: official.id, target: { kind: "sector", id: 999999 } } })
		expect(other).toEqual({ accepted: false, reason: "missing-target" })
		first.capitalTier = 0
		SECTORS.month({ state })
		LEADERS.month({ state })
		expect(official.assignment.kind).toBe("none")
		STATS.governor = { sector: sector.id, systems: sector.systems.length }
	})

	it("starts the seeded official as governor of the core sector", () => {
		const state = game()
		for (let empire = 0; empire < state.galaxy.homes.length - state.actors.records.length; empire++) {
			const core = SECTOR_RECORDS.coreOf({ state, empire })!
			const governor = state.leaders[empire]!.roster.find((leader) => leader.assignment.kind === "sector")!
			expect(governor.assignment).toEqual({ kind: "sector", id: core.id })
		}
	})
})

describe("planetary decisions", () => {
	function stocked(state: GameState, empire: number): void {
		state.stockpiles[empire]!.resources["consumer-goods"] = 5000
		state.stockpiles[empire]!.resources.unity = 5000
	}

	it("charges the pop-tier cost, applies the amenity modifier and refuses a second enactment", () => {
		const state = game()
		const empire = regularEmpire(state)
		const colony = settle(state, empire, bodyIn(state, state.galaxy.homes[empire]!), 100)
		stocked(state, empire)
		const command = { kind: "enact-decision", empire, colony: colony.id, decision: "luxury-drive" } as const
		const before = state.stockpiles[empire]!.resources["consumer-goods"]
		expect(MODIFIERS.of({ state, scope: { kind: "colony", colony: colony.id } }).amenities ?? 0).toBe(0)
		expect(COMMANDS.apply({ state, command })).toEqual({ accepted: true })
		expect(before - state.stockpiles[empire]!.resources["consumer-goods"]).toBe(100)
		expect(MODIFIERS.of({ state, scope: { kind: "colony", colony: colony.id } }).amenities).toBeCloseTo(0.25, 9)
		expect(COMMANDS.apply({ state, command })).toEqual({ accepted: false, reason: "not-allowed" })
		const capital = SECTOR_RECORDS.coreOf({ state, empire })!.capital
		const capitalBefore = state.stockpiles[empire]!.resources["consumer-goods"]
		const tier = TABLES.decisions().decisions.find((row) => row.id === "luxury-drive")!.cost.find((entry) => CONDITIONS.evaluate({ predicate: entry.when, context: COLONY_CONTEXT.of({ state, colony: state.colonies[capital]! }) }))!
		expect(tier.resources["consumer-goods"]).toBeGreaterThan(100)
		expect(COMMANDS.apply({ state, command: { ...command, colony: capital } })).toEqual({ accepted: true })
		expect(capitalBefore - state.stockpiles[empire]!.resources["consumer-goods"]).toBe(tier.resources["consumer-goods"])
	})

	it("raises the colony's amenity supply and lasts 3600 days", () => {
		const state = game()
		const empire = regularEmpire(state)
		const capital = SECTOR_RECORDS.coreOf({ state, empire })!.capital
		state.sectors.colonies[capital]!.modifiers = []
		stocked(state, empire)
		STABILITY.month({ state })
		const plain = state.colonies[capital]!.stability.amenities
		COMMANDS.apply({ state, command: { kind: "enact-decision", empire, colony: capital, decision: "luxury-drive" } })
		STABILITY.month({ state })
		const boosted = state.colonies[capital]!.stability.amenities
		expect(boosted / plain).toBeCloseTo(1.25, 6)
		const expires = state.sectors.colonies[capital]!.modifiers[0]!.expires
		expect(expires).toBe(state.day + 3600)
		expect(expires - state.day).toBe(10 * DAYS_PER_YEAR)
		state.day = expires - 1
		SECTORS.month({ state })
		expect(state.sectors.colonies[capital]!.modifiers).toHaveLength(1)
		state.day = expires
		SECTORS.month({ state })
		expect(state.sectors.colonies[capital]!.modifiers).toHaveLength(0)
		STATS.luxury = { plain, boosted }
	})

	it("rejects unaffordable, foreign, unknown and unavailable decisions", () => {
		const state = game()
		const empire = regularEmpire(state)
		const capital = SECTOR_RECORDS.coreOf({ state, empire })!.capital
		state.stockpiles[empire]!.resources["consumer-goods"] = 0
		const base = { kind: "enact-decision", empire, colony: capital } as const
		expect(COMMANDS.apply({ state, command: { ...base, decision: "luxury-drive" } })).toEqual({ accepted: false, reason: "unaffordable" })
		expect(COMMANDS.apply({ state, command: { ...base, decision: "nonsense" } })).toEqual({ accepted: false, reason: "unknown-decision" })
		expect(COMMANDS.apply({ state, command: { ...base, decision: "slow-growth" } })).toEqual({ accepted: false, reason: "unaffordable" })
		COMMANDS.apply({ state, command: { kind: "set-policy", empire, group: "population-controls", option: "population-controls-allowed" } })
		expect(COMMANDS.apply({ state, command: { ...base, decision: "slow-growth" } })).toEqual({ accepted: false, reason: "not-available" })
		expect(COMMANDS.apply({ state, command: { ...base, empire: 99, decision: "luxury-drive" } })).toEqual({ accepted: false, reason: "invalid-empire" })
		const foreign = state.colonies.find((colony) => colony.empire !== empire)!
		expect(COMMANDS.apply({ state, command: { ...base, colony: foreign.id, decision: "luxury-drive" } })).toEqual({ accepted: false, reason: "unknown-colony" })
	})

	it("the AI never enacts slow-growth, whose guard did not extract, even with unity to spare", () => {
		const state = game()
		const empire = regularEmpire(state)
		const capital = SECTOR_RECORDS.coreOf({ state, empire })!.capital
		stocked(state, empire)
		state.stockpiles[empire]!.resources.unity = 1e9
		expect(DECISIONS.available({ state, colony: state.colonies[capital]! }).some((row) => row.id === "slow-growth")).toBe(true)
		expect(TABLES.decisions().decisions.find((row) => row.id === "slow-growth")!.aiWeight.base).toBe(0)
		AI_SECTORS.step({ state })
		expect(state.sectors.colonies[capital]!.modifiers.map((modifier) => modifier.id)).not.toContain("slowed-growth")
	})

	it("the AI enacts the stability decision below the low-stability line and not above it", () => {
		const state = game()
		const empire = regularEmpire(state)
		const capital = SECTOR_RECORDS.coreOf({ state, empire })!.capital
		state.sectors.colonies[capital]!.modifiers = []
		stocked(state, empire)
		COMMANDS.apply({ state, command: { kind: "set-policy", empire, group: "population-controls", option: "population-controls-allowed" } })
		state.colonies[capital]!.stability.value = STABILITY.LOW_PLANET_STABILITY + 5
		AI_SECTORS.step({ state })
		expect(state.sectors.colonies[capital]!.modifiers).toHaveLength(0)
		state.colonies[capital]!.stability.value = STABILITY.LOW_PLANET_STABILITY - 5
		AI_SECTORS.step({ state })
		expect(state.sectors.colonies[capital]!.modifiers.map((modifier) => modifier.id)).toEqual(["luxury-surge"])
		const spent = state.log.filter((entry) => entry.kind === "enact-decision" && entry.accepted).length
		AI_SECTORS.step({ state })
		expect(state.log.filter((entry) => entry.kind === "enact-decision" && entry.accepted).length).toBe(spent)
		STATS.ai = { minWeight: AI_SECTORS.AI_DECISION_MIN_WEIGHT, enacted: spent }
	})
})
