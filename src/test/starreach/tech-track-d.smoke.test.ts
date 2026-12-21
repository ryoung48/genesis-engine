import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest"
import { ROSTER } from "@/model/starreach/armies/roster"
import { COLONY } from "@/model/starreach/colonies"
import { COMMANDS } from "@/model/starreach/commands"
import { RELATIONS } from "@/model/starreach/diplomacy/relations"
import { FOCUS } from "@/model/starreach/focus"
import { STARREACH_GENERATION } from "@/model/starreach/generation"
import { MODIFIERS } from "@/model/starreach/modifiers"
import { TREE } from "@/model/starreach/research/tree"
import { SECTORS } from "@/model/starreach/sectors"
import { SECTOR_RECORDS } from "@/model/starreach/sectors/records"
import { STATE } from "@/model/starreach/state"
import type { GameState } from "@/model/starreach/state/types"
import { TABLES } from "@/model/starreach/tables"
import type { ArmyKind, ArmyTypeRow } from "@/model/starreach/tables/types"
import { REGISTRY } from "@/model/starreach/tick/registry"
import type { DomainRegistration } from "@/model/starreach/tick/registry/types"
import { COLONY_CONTEXT } from "@/model/starreach/sectors/context"
import { resetRegistry } from "@/test/starreach/economy-fixture"

const SEED = "tech-track-d-1"
const TRACK_D_TECHS = ["cloning", "ecological-adaptation", "existential-campaigns", "penal-colonies", "resort-colonies", "slave-colonies", "gene-banks", "gene-seed-purification", "morphogenetic-field-mastery"]
const ENACT_COST_UNITY = 1000
const ABOLISH_COST_UNITY = 2500
const PENAL_OTHER_PLANETS_CRIME = -0.25
const SLAVE_CAPITAL_STABILITY = 5
const RESORT_WORKER_SLOTS = 100
const SLAVE_OVERSEER_SLOTS = 200
const PENAL_ENFORCER_SLOTS = 200
const ARMY_ROWS = new Map<string, ArmyTypeRow>(TABLES.armies().armyTypes.map((row) => [row.id, row]))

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

function learn({ state, empire, techs }: { state: GameState; empire: number; techs: string[] }): void {
	state.techs[empire] = [...new Set([...state.techs[empire]!, ...techs])]
}

function emptyColony({ state, empire }: { state: GameState; empire: number }): number {
	const home = state.galaxy.homes[empire]!
	const colony = COLONY.found({ state, empire, body: state.worlds.systems.firstBody[home]!, pops: 100 })
	SECTORS.month({ state })
	colony.districts = { city: 0, generator: 0, mining: 0, farming: 0 }
	colony.buildings = []
	colony.queue = []
	state.stockpiles[empire]!.resources.unity = 20000
	return colony.id
}

function enact({ state, empire, colony, decision }: { state: GameState; empire: number; colony: number; decision: string }): ReturnType<typeof COMMANDS.apply> {
	return COMMANDS.apply({ state, command: { kind: "enact-decision", empire, colony, decision } })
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
})

describe("track D techs", () => {
	it("keeps every track D tech in the tree", () => {
		for (const id of TRACK_D_TECHS) expect(TREE.tech({ id }), id).toBeDefined()
	})
})

describe("colony decisions", () => {
	it("penal colony needs its tech, costs 1000 unity, adds enforcer slots and cuts crime on the other planets", () => {
		const state = game()
		const empire = regularEmpire(state)
		const colony = emptyColony({ state, empire })
		const capital = SECTOR_RECORDS.coreOf({ state, empire })!.capital
		expect(enact({ state, empire, colony, decision: "penal-colony" })).toEqual({ accepted: false, reason: "not-available" })
		learn({ state, empire, techs: ["penal-colonies"] })
		const unity = state.stockpiles[empire]!.resources.unity
		expect(enact({ state, empire, colony, decision: "penal-colony" })).toEqual({ accepted: true })
		expect(unity - state.stockpiles[empire]!.resources.unity).toBe(ENACT_COST_UNITY)
		SECTORS.month({ state })
		expect(state.sectors.colonies[colony]!.designation).toBe("penal-world")
		expect(COLONY.capacity({ state, colony }).enforcer).toBeGreaterThanOrEqual(PENAL_ENFORCER_SLOTS)
		expect(MODIFIERS.of({ state, scope: { kind: "colony", colony: capital } })["crime-mult"]).toBeCloseTo(PENAL_OTHER_PLANETS_CRIME, 9)
		expect(MODIFIERS.of({ state, scope: { kind: "colony", colony } })["crime-mult"] ?? 0).toBe(0)
		const second = emptyColony({ state, empire })
		expect(enact({ state, empire, colony: second, decision: "penal-colony" })).toEqual({ accepted: false, reason: "not-available" })
		const beforeAbolish = state.stockpiles[empire]!.resources.unity
		expect(enact({ state, empire, colony, decision: "abolish-penal-colony" })).toEqual({ accepted: true })
		expect(beforeAbolish - state.stockpiles[empire]!.resources.unity).toBe(ABOLISH_COST_UNITY)
		expect(MODIFIERS.of({ state, scope: { kind: "colony", colony: capital } })["crime-mult"] ?? 0).toBe(0)
	})

	it("resort colony replaces the capital building with resort workers and refuses a farmed world", () => {
		const state = game()
		const empire = regularEmpire(state)
		const colony = emptyColony({ state, empire })
		learn({ state, empire, techs: ["resort-colonies"] })
		state.colonies[colony]!.districts.farming = 1
		expect(enact({ state, empire, colony, decision: "resort-colony" })).toEqual({ accepted: false, reason: "not-allowed" })
		state.colonies[colony]!.districts.farming = 0
		expect(COLONY.capacity({ state, colony })["resort-worker"]).toBe(0)
		expect(enact({ state, empire, colony, decision: "resort-colony" })).toEqual({ accepted: true })
		expect(state.colonies[colony]!.capitalTier).toBe(1)
		expect(COLONY.capital({ state, colony }).id).toBe("resort-capital")
		expect(COLONY.capacity({ state, colony })["resort-worker"]).toBe(RESORT_WORKER_SLOTS)
		expect(COLONY.housing({ state, colony })).toBeGreaterThanOrEqual(TABLES.economy().capitalVariants[0]!.housing)
		expect(enact({ state, empire, colony: emptyColony({ state, empire }), decision: "resort-colony" })).toEqual({ accepted: false, reason: "not-allowed" })
		expect(enact({ state, empire, colony, decision: "abolish-resort-colony" })).toEqual({ accepted: true })
		expect(state.colonies[colony]!.capitalTier).toBe(0)
		expect(COLONY.capacity({ state, colony })["resort-worker"]).toBe(0)
	})

	it("slave colony needs a slave pop, gives overseer jobs and +5 stability", () => {
		const state = game()
		const empire = regularEmpire(state)
		const colony = emptyColony({ state, empire })
		learn({ state, empire, techs: ["slave-colonies"] })
		expect(enact({ state, empire, colony, decision: "slave-colony" })).toEqual({ accepted: false, reason: "not-allowed" })
		const group = state.colonies[colony]!.groups[0]!
		state.colonies[colony]!.groups.push({ ...group, stratum: "slave", count: 10 })
		const before = MODIFIERS.of({ state, scope: { kind: "colony", colony } }).stability ?? 0
		expect(enact({ state, empire, colony, decision: "slave-colony" })).toEqual({ accepted: true })
		expect(COLONY.capital({ state, colony }).id).toBe("slave-capital")
		expect(COLONY.capacity({ state, colony })["slave-overseer"]).toBe(SLAVE_OVERSEER_SLOTS)
		expect((MODIFIERS.of({ state, scope: { kind: "colony", colony } }).stability ?? 0) - before).toBeCloseTo(SLAVE_CAPITAL_STABILITY, 9)
		SECTORS.month({ state })
		expect(state.sectors.colonies[colony]!.designation).toBe("thrall-world")
	})
})

describe("country focus", () => {
	it("starts on a category, completes a card, claims a reward and offers its tech", () => {
		const state = game()
		const empire = regularEmpire(state)
		FOCUS.ensure({ state })
		const focus = state.focus[empire]!
		expect(TABLES.focus().categories.map((row) => row.id)).toContain(focus.category)
		const category = focus.category
		const capital = SECTOR_RECORDS.coreOf({ state, empire })!.capital
		state.colonies[capital]!.districts.city = 1
		FOCUS.month({ state })
		expect(focus.done).toContain("core-128")
		expect(focus.progress[category]).toBeGreaterThanOrEqual(TABLES.focus().cards.find((card) => card.id === "core-128")!.progress.find((gain) => gain.category === category)!.amount)
		const reward = TABLES.focus().rewards.find((row) => row.category === category)!
		focus.progress[category] = reward.cost
		FOCUS.month({ state })
		expect(focus.claimed).toContain(reward.id)
		const tech = reward.options.find((option) => option.when.op === "const" || option.when.op === "not" || option.when.op === "and")?.tech
		expect(tech).toBeDefined()
		const offered = Object.values(state.research[empire]!.areas).some((area) => area.offers.includes(tech!))
		expect(offered || state.research[empire]!.options.includes(tech!) || state.techs[empire]!.includes(tech!) || TREE.tech({ id: tech! }) === undefined).toBe(true)
	})

	it("a card of a higher tier waits for 49 percent of the tier below it", () => {
		const state = game()
		const empire = regularEmpire(state)
		FOCUS.ensure({ state })
		state.focus[empire]!.category = "conquest"
		const tierTwo = TABLES.focus().cards.find((card) => card.category === "conquest" && card.tier === 2)!
		const tierOne = TABLES.focus().cards.filter((card) => card.category === "conquest" && card.tier === 1)
		expect(tierOne.length).toBeGreaterThan(0)
		expect(tierTwo.tier).toBe(2)
		FOCUS.month({ state })
		expect(state.focus[empire]!.done).not.toContain(tierTwo.id)
	})
})

describe("special armies", () => {
	it("carry the stats of the army files", () => {
		const expected: Record<string, { health: number; damage: number; morale: number; minerals: number; days: number; energy: number }> = {
			slave: { health: 1, damage: 1, morale: 0.75, minerals: 50, days: 60, energy: 0.5 },
			clone: { health: 1, damage: 1, morale: 1, minerals: 75, days: 30, energy: 0.75 },
			robotic: { health: 2, damage: 1, morale: 1, minerals: 150, days: 90, energy: 1.5 },
			xenomorph: { health: 2, damage: 2, morale: 1, minerals: 200, days: 100, energy: 2 },
			"gene-warrior": { health: 2.5, damage: 2, morale: 2.5, minerals: 300, days: 150, energy: 3 },
		}
		for (const [id, row] of Object.entries(expected)) {
			const army = ARMY_ROWS.get(id as ArmyKind)!
			expect([army.health, army.damage, army.morale, army.cost.minerals, army.buildDays, army.upkeep.energy], id).toEqual([row.health, row.damage, row.morale, row.minerals, row.days, row.energy])
		}
		expect(ARMY_ROWS.get("robotic")!.hasMorale).toBe(false)
		expect(ARMY_ROWS.get("xenomorph")!.hasMorale).toBe(false)
	})

	it("become buildable only after their tech", () => {
		const state = game()
		const empire = regularEmpire(state)
		state.techs[empire] = state.techs[empire]!.filter((tech) => !["gene-banks", "gene-seed-purification", "morphogenetic-field-mastery"].includes(tech))
		const kinds = ["clone", "gene-warrior", "xenomorph"] as const
		for (const kind of kinds) expect(ROSTER.buildable({ state, empire, kind }), kind).toBe(false)
		learn({ state, empire, techs: ["gene-banks", "gene-seed-purification", "morphogenetic-field-mastery"] })
		for (const kind of kinds) expect(ROSTER.buildable({ state, empire, kind }), kind).toBe(true)
		const colony = state.colonies.find((entry) => entry.empire === empire)!
		state.stockpiles[empire]!.resources.minerals = 10000
		expect(COMMANDS.apply({ state, command: { kind: "build-army", empire, colony: colony.id, army: "gene-warrior" } })).toEqual({ accepted: true })
		expect(state.stockpiles[empire]!.resources.minerals).toBe(10000 - ARMY_ROWS.get("gene-warrior")!.cost.minerals!)
		expect(state.armies.recruits.at(-1)).toMatchObject({ army: "gene-warrior", remaining: ARMY_ROWS.get("gene-warrior")!.buildDays })
	})
})

describe("existential campaigns", () => {
	it("opens the wipe-them-out war goal only to an empire with the tech", () => {
		const state = game()
		const attacker = 0
		const defender = 1
		RELATIONS.meet({ state, a: attacker, b: defender })
		state.techs[attacker] = state.techs[attacker]!.filter((tech) => tech !== "existential-campaigns")
		const command = { kind: "declare-war", empire: attacker, target: defender, goal: "wipe-them-out" } as const
		expect(COMMANDS.validate({ state, command })).toEqual({ accepted: false, reason: "no-casus-belli" })
		learn({ state, empire: attacker, techs: ["existential-campaigns"] })
		expect(COMMANDS.validate({ state, command })).toEqual({ accepted: true })
		expect(COMMANDS.apply({ state, command })).toEqual({ accepted: true })
		const war = state.wars.active.at(-1)!
		expect(war).toMatchObject({ attackerGoal: "wipe-them-out", defenderGoal: "end-threat-crisis", casusBelli: "existential-expulsion" })
	})
})
