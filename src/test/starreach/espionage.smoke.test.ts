import { RESOURCE_STOCK } from "@/model/starreach/economy/resources"
import { mkdirSync, writeFileSync } from "node:fs"
import { afterAll, afterEach, beforeEach, describe, expect, it } from "vitest"
import { COMMANDS } from "@/model/starreach/commands"
import type { Command } from "@/model/starreach/commands/types"
import { RELATIONS } from "@/model/starreach/diplomacy/relations"
import { OPINION } from "@/model/starreach/diplomacy/relations/opinion"
import { TRUST } from "@/model/starreach/diplomacy/relations/trust"
import { INTEL } from "@/model/starreach/espionage/intel"
import { SPY_NETWORKS } from "@/model/starreach/espionage/networks"
import { TREE } from "@/model/starreach/research/tree"
import { OPERATIONS } from "@/model/starreach/espionage/operations"
import type { GameState } from "@/model/starreach/state/types"
import { TABLES } from "@/model/starreach/tables"
import type { OperationId } from "@/model/starreach/tables/types"
import { REGISTRY } from "@/model/starreach/tick/registry"
import { quietGame } from "@/test/starreach/fleets-fixture"

const SEED = "espionage-1"
const TABLE = TABLES.espionage()
const C = TABLE.constants[0]
const OBSERVED: Record<string, unknown> = {}
const A = 0
const B = 1
const THIRD = 2
const FULL_LEVEL = 100

function apply({ state, command }: { state: GameState; command: Command }): ReturnType<typeof COMMANDS.apply> {
	return COMMANDS.apply({ state, command })
}

function meet({ state, a, b }: { state: GameState; a: number; b: number }): void {
	RELATIONS.meet({ state, a, b })
}

function year({ state }: { state: GameState }): void {
	for (let month = 0; month < 12; month++) INTEL.month({ state })
}

function wealthy({ state }: { state: GameState }): void {
	const stock = state.stockpiles[A]!.resources
	stock.influence = 5000
	stock.energy = 5000
}

function strongNetwork({ state }: { state: GameState }): void {
	meet({ state, a: A, b: B })
	meet({ state, a: A, b: THIRD })
	meet({ state, a: THIRD, b: B })
	wealthy({ state })
	apply({ state, command: { kind: "build-spy-network", empire: A, target: B } })
	SPY_NETWORKS.networkOf({ state, empire: A, target: B })!.level = FULL_LEVEL
}

function operate({ state, operation }: { state: GameState; operation: OperationId }): ReturnType<typeof COMMANDS.apply> {
	return apply({ state, command: { kind: "start-operation", empire: A, target: B, operation } })
}

function finish({ state }: { state: GameState }): void {
	for (let month = 0; month < 40 && state.espionage.operations.length > 0; month++) OPERATIONS.month({ state })
}

describe("espionage and intel", () => {
	let state: GameState

	beforeEach(() => {
		state = quietGame({ seed: SEED, sources: [] })
		state.relations.personalities.fill("balanced")
		for (const government of state.governments) government.civics = []
	})

	afterEach(() => {
		REGISTRY.install({ domains: [] })
	})

	afterAll(() => {
		mkdirSync("stats/starreach", { recursive: true })
		writeFileSync("stats/starreach/espionage-unit.json", JSON.stringify(OBSERVED, null, 2))
	})

	it("raises intel 12 a year toward the pact floor of 20 and decays 1 a year above it", () => {
		meet({ state, a: A, b: B })
		RELATIONS.add({ state, kind: "nap", from: A, to: B })
		expect(INTEL.floorOf({ state, holder: A, target: B })).toBe(C.intelFromNonAggressionPact)
		INTEL.set({ state, holder: A, target: B, value: 0 })
		year({ state })
		expect(INTEL.of({ state, holder: A, target: B })).toBeCloseTo(C.intelYearlyIncrease, 10)
		year({ state })
		expect(INTEL.of({ state, holder: A, target: B })).toBe(C.intelFromNonAggressionPact)
		INTEL.set({ state, holder: A, target: B, value: 50 })
		year({ state })
		expect(INTEL.of({ state, holder: A, target: B })).toBeCloseTo(50 - C.intelYearlyDecrease, 10)
		for (let years = 0; years < 40; years++) year({ state })
		expect(INTEL.of({ state, holder: A, target: B })).toBe(C.intelFromNonAggressionPact)
		OBSERVED.drift = { increase: C.intelYearlyIncrease, decrease: C.intelYearlyDecrease, napFloor: C.intelFromNonAggressionPact }
	})

	it("adds the embassy bonus and half of trust to the floor", () => {
		meet({ state, a: A, b: B })
		const bare = INTEL.floorOf({ state, holder: A, target: B })
		expect(bare).toBe(C.intelFromCommunications)
		RELATIONS.add({ state, kind: "embassy", from: A, to: B })
		TRUST.add({ state, holder: A, target: B, amount: 40 })
		expect(INTEL.floorOf({ state, holder: A, target: B })).toBeCloseTo(bare + C.intelFromEmbassy + 20, 10)
		expect(INTEL.floorOf({ state, holder: A, target: THIRD })).toBe(0)
	})

	it("reads the level from 10-point bands and unlocks each category at its level", () => {
		meet({ state, a: A, b: B })
		const levels: Record<number, number> = {}
		for (const value of [0, 9.9, 10, 20, 29, 30, 99, 100]) {
			INTEL.set({ state, holder: A, target: B, value })
			levels[value] = INTEL.levelOf({ state, holder: A, target: B })
		}
		expect(levels).toEqual({ 0: 0, 9.9: 0, 10: 1, 20: 2, 29: 2, 30: 3, 99: 9, 100: 10 })
		const unlocked = (value: number) => {
			INTEL.set({ state, holder: A, target: B, value })
			return INTEL.CATEGORIES.filter((category) => INTEL.unlocked({ state, holder: A, target: B, category }))
		}
		expect(unlocked(5)).toEqual([])
		expect(unlocked(10)).toEqual(["government"])
		expect(unlocked(20)).toEqual(["government", "diplomacy"])
		expect(unlocked(30)).toEqual(INTEL.CATEGORIES)
		OBSERVED.unlockLevels = Object.fromEntries(INTEL.CATEGORIES.map((category) => [category, INTEL.unlockLevel({ category })]))
	})

	it("builds a spy network with one envoy and gains a level for every 5 + 5 x level points", () => {
		meet({ state, a: A, b: B })
		const used = state.relations.envoys.length
		expect(apply({ state, command: { kind: "build-spy-network", empire: A, target: B } })).toEqual({ accepted: true })
		expect(apply({ state, command: { kind: "build-spy-network", empire: A, target: B } })).toEqual({ accepted: false, reason: "network-exists" })
		expect(apply({ state, command: { kind: "build-spy-network", empire: A, target: THIRD } })).toEqual({ accepted: false, reason: "no-contact" })
		expect(state.relations.envoys.length).toBe(used)
		const network = SPY_NETWORKS.networkOf({ state, empire: A, target: B })!
		const daily = SPY_NETWORKS.dailyProgress({ state, empire: A, target: B })
		expect(daily).toBeGreaterThanOrEqual(C.spyNetworkDailyEnvoyScore)
		const days = 400
		for (let day = 0; day < days; day++) SPY_NETWORKS.day({ state })
		let level = 0
		let spent = 0
		while (spent + SPY_NETWORKS.levelCost(level) <= days * daily + 1e-9) {
			spent += SPY_NETWORKS.levelCost(level)
			level += 1
		}
		expect(network.level).toBe(level)
		expect(SPY_NETWORKS.levelCost(0)).toBe(C.spyNetworkBaseLevelScore)
		expect(SPY_NETWORKS.levelCost(3)).toBe(C.spyNetworkBaseLevelScore + 3 * C.spyNetworkPerLevelScore)
		expect(SPY_NETWORKS.maxLevel({ state, empire: A, target: B })).toBe(C.spyNetworkLevels)
		OBSERVED.network = { daily, daysTo: days, levelReached: network.level }
	})

	it("stops a network at its maximum level and decays it a level a month once its envoy is gone", () => {
		meet({ state, a: A, b: B })
		apply({ state, command: { kind: "build-spy-network", empire: A, target: B } })
		const network = SPY_NETWORKS.networkOf({ state, empire: A, target: B })!
		network.level = C.spyNetworkLevels
		for (let day = 0; day < 100; day++) SPY_NETWORKS.day({ state })
		expect(network.level).toBe(C.spyNetworkLevels)
		for (let slot = 0; slot < 3; slot++) state.relations.envoys.push({ empire: A, target: THIRD, mode: "harm" })
		SPY_NETWORKS.month({ state })
		expect(network.level).toBe(C.spyNetworkLevels - C.spyNetworkMonthlyDecay)
	})

	it("adds the intel level of a network to the floor of the pair", () => {
		meet({ state, a: A, b: B })
		apply({ state, command: { kind: "build-spy-network", empire: A, target: B } })
		const bare = INTEL.floorOf({ state, holder: A, target: B })
		SPY_NETWORKS.networkOf({ state, empire: A, target: B })!.level = 30
		expect(INTEL.floorOf({ state, holder: A, target: B })).toBe(bare + 30)
	})

	it("needs difficulty successful rolls of 14 or more, so a weak network never finishes and a full one finishes in difficulty months", () => {
		strongNetwork({ state })
		const network = SPY_NETWORKS.networkOf({ state, empire: A, target: B })!
		const row = OPERATIONS.rowOf({ kind: "gather-information" })
		network.level = row.spyPower
		expect(operate({ state, operation: "gather-information" })).toEqual({ accepted: true })
		for (let month = 0; month < 60; month++) OPERATIONS.month({ state })
		expect(state.espionage.operations[0]!.successes).toBe(0)
		expect(SPY_NETWORKS.rollChance({ state, empire: A, target: B })).toBe(0)
		state.espionage.operations = []
		network.reserved = 0
		network.level = FULL_LEVEL
		const before = INTEL.of({ state, holder: A, target: B })
		const influence = state.stockpiles[A]!.resources.influence
		expect(operate({ state, operation: "gather-information" })).toEqual({ accepted: true })
		expect(state.stockpiles[A]!.resources.influence).toBe(influence - row.influence)
		expect(network.reserved).toBe(row.spyPower)
		for (let month = 0; month < row.difficulty - 1; month++) OPERATIONS.month({ state })
		expect(state.espionage.operations.length).toBe(1)
		OPERATIONS.month({ state })
		expect(state.espionage.operations.length).toBe(0)
		expect(network.reserved).toBe(0)
		expect(INTEL.of({ state, holder: A, target: B })).toBeCloseTo(Math.min(C.intelCap, before + C.opIntelGain), 10)
		expect(state.espionage.records.at(-1)).toMatchObject({ kind: "gather-information", outcome: "success", rolls: row.difficulty })
		OBSERVED.rolls = { success: C.espionageOperationSuccessScore, dice: [C.espionageOperationDiceRollMin, C.espionageOperationDiceRollMax], difficulty: row.difficulty }
	})

	it("rejects operations without a network, without enough network level and without the influence or energy", () => {
		meet({ state, a: A, b: B })
		wealthy({ state })
		expect(operate({ state, operation: "gather-information" })).toEqual({ accepted: false, reason: "no-network" })
		apply({ state, command: { kind: "build-spy-network", empire: A, target: B } })
		expect(operate({ state, operation: "gather-information" })).toEqual({ accepted: false, reason: "network-too-weak" })
		SPY_NETWORKS.networkOf({ state, empire: A, target: B })!.level = FULL_LEVEL
		state.stockpiles[A]!.resources.influence = 0
		expect(operate({ state, operation: "gather-information" })).toEqual({ accepted: false, reason: "unaffordable-operation" })
		wealthy({ state })
		expect(operate({ state, operation: "gather-information" })).toEqual({ accepted: true })
		expect(operate({ state, operation: "gather-information" })).toEqual({ accepted: false, reason: "operation-running" })
	})

	it("applies each operation's effect when it succeeds", () => {
		strongNetwork({ state })
		const records = (holder: number, modifier: string) => OPINION.valueOf({ state, holder, target: B, modifier })
		const run = (operation: OperationId) => {
			state.espionage.operations = []
			SPY_NETWORKS.networkOf({ state, empire: A, target: B })!.reserved = 0
			wealthy({ state })
			expect(operate({ state, operation })).toEqual({ accepted: true })
			finish({ state })
		}
		run("diplomatic-incident")
		expect(records(THIRD, "diplomatic-incident")).toBeLessThan(0)
		expect(records(A, "diplomatic-incident")).toBe(0)
		run("smear-campaign")
		expect(records(THIRD, "smear-campaign")).toBeLessThan(0)
		state.stockpiles[B]!.resources.influence = 100
		run("extort-favors")
		const row = OPERATIONS.rowOf({ kind: "extort-favors" })
		expect(state.stockpiles[B]!.resources.influence).toBe(100 - C.opExtortInfluence)
		expect(state.stockpiles[A]!.resources.influence).toBe(Math.min(RESOURCE_STOCK.INFLUENCE_CAP, 5000 - row.influence + C.opExtortInfluence))
		const stolen = TREE.techs.find((tech) => !state.techs[A]!.includes(tech.id) && tech.tier === 1)!
		state.techs[B]!.push(stolen.id)
		const tracked = () => Object.values(state.research[A]!.areas).reduce((sum, area) => sum + area.progress, 0)
		const progress = tracked()
		run("steal-technology")
		expect(tracked()).toBeGreaterThan(progress)
		const base = state.starbases.bases.find((entry) => entry.empire === B)
		if (base !== undefined) {
			base.modules.push("hangar-bay")
			const modules = base.modules.length
			run("sabotage-starbase")
			expect(base.modules.length).toBe(modules - 1)
		}
		OBSERVED.effects = { extortInfluence: C.opExtortInfluence, stealShare: C.opStealTechShare }
	})

	it("refuses a spark-rebellion operation unless the target is the galactic emperor", () => {
		strongNetwork({ state })
		wealthy({ state })
		expect(operate({ state, operation: "spark-rebellion" })).toEqual({ accepted: false, reason: "operation-unavailable" })
	})

	it("reveals a long operation by a roll of 1, adding a caught-spying record and losing trust", () => {
		strongNetwork({ state })
		TRUST.add({ state, holder: B, target: A, amount: 50 })
		let caught = false
		for (let attempt = 0; attempt < 60 && !caught; attempt++) {
			state.espionage.operations = []
			SPY_NETWORKS.networkOf({ state, empire: A, target: B })!.reserved = 0
			wealthy({ state })
			operate({ state, operation: "gather-information" })
			finish({ state })
			caught = state.espionage.records.at(-1)!.revealed
		}
		expect(caught).toBe(true)
		expect(OPINION.valueOf({ state, holder: B, target: A, modifier: "caught-spying" })).toBeLessThan(0)
		expect(TRUST.of({ state, holder: B, target: A })).toBeLessThan(50)
		OBSERVED.detection = { roll: C.opDetectionRoll, trustLoss: C.opDetectionTrustLoss }
	})

	it("shows the AI a level-0 empire's fleet power within 50 percent and the exact value once the category unlocks", () => {
		meet({ state, a: A, b: B })
		const truth = 1000
		const readings: number[] = []
		for (let target = 1; target < state.galaxy.homes.length; target++) {
			INTEL.set({ state, holder: A, target, value: 0 })
			readings.push(INTEL.estimate({ state, holder: A, target, category: "military", truth }))
		}
		for (const reading of readings) {
			expect(reading).toBeGreaterThanOrEqual(truth * (1 - C.estimateError))
			expect(reading).toBeLessThanOrEqual(truth * (1 + C.estimateError))
		}
		expect(new Set(readings).size).toBeGreaterThan(1)
		INTEL.set({ state, holder: A, target: B, value: 15 })
		const partial = INTEL.estimate({ state, holder: A, target: B, category: "military", truth })
		expect(Math.abs(partial - truth)).toBeLessThanOrEqual(truth * C.estimateError * (1 - 1 / INTEL.unlockLevel({ category: "military" })) + 1e-9)
		INTEL.set({ state, holder: A, target: B, value: 30 })
		expect(INTEL.estimate({ state, holder: A, target: B, category: "military", truth })).toBe(truth)
		OBSERVED.estimate = { error: C.estimateError, readings: readings.slice(0, 5) }
	})

	it("grows the intel matrix with the new empire", () => {
		meet({ state, a: A, b: B })
		INTEL.set({ state, holder: A, target: B, value: 33 })
		const count = state.galaxy.homes.length
		state.galaxy.homes = Int32Array.from([...state.galaxy.homes, 0])
		state.relations.strength = new Float64Array(count + 1)
		INTEL.grow({ state })
		expect(state.espionage.intel.length).toBe((count + 1) ** 2)
		expect(state.espionage.intel[A * (count + 1) + B]).toBe(33)
	})
})
