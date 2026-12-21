import { mkdirSync, writeFileSync } from "node:fs"
import { afterAll, beforeAll, describe, expect, it } from "vitest"
import { AI_EDICTS } from "@/model/starreach/ai/edicts"
import { AI_POLICIES } from "@/model/starreach/ai/policies"
import { COLONY } from "@/model/starreach/colonies"
import { COMMANDS } from "@/model/starreach/commands"
import { CONDITIONS } from "@/model/starreach/conditions"
import { ECONOMY } from "@/model/starreach/economy"
import { MODIFIERS } from "@/model/starreach/modifiers"
import type { ModifierSource } from "@/model/starreach/modifiers/types"
import { COUNCIL_COHESION } from "@/model/starreach/politics/council/cohesion"
import { EDICTS } from "@/model/starreach/politics/edicts"
import { POLICIES } from "@/model/starreach/politics/policies"
import { TRADITIONS } from "@/model/starreach/politics/traditions"
import { COST } from "@/model/starreach/research/cost"
import { OFFERS } from "@/model/starreach/research/offers"
import { DECISIONS } from "@/model/starreach/sectors/decisions"
import type { GameState } from "@/model/starreach/state/types"
import { TABLES } from "@/model/starreach/tables"
import { resetRegistry } from "@/test/starreach/economy-fixture"
import { quietGame, restore } from "@/test/starreach/fleets-fixture"

const SEED = "politics-1"
const STATS: Record<string, unknown> = {}
const POLICY_DAYS = 3600
const POLICIES_TABLE = TABLES.policies()
const EDICTS_TABLE = TABLES.edicts()
const MORE_FUND: ModifierSource = ({ scope }) => (scope.kind === "empire" ? { "edict-capacity": 1000 } : {})
const NO_FUND: ModifierSource = ({ scope }) => (scope.kind === "empire" ? { "edict-capacity": -1000 } : {})
const DAYS_PER_MONTH = 30
const TRADE_TRADITION = "mercantile-adaptive-economic-policies"
const TIER_ONE = "fortify-the-border"

let EMPIRE = 0

function game(sources: ModifierSource[] = []): GameState {
	const state = quietGame({ seed: SEED, sources })
	EMPIRE = state.empireTypes.findIndex((type, empire) => type.kind === "regular" && type.origin === "default" && OFFERS.context({ state, empire }).authorityKind === "regular")
	state.stockpiles[EMPIRE]!.resources.unity = 1000
	state.governments[EMPIRE]!.ethics = []
	state.policies[EMPIRE] = { held: {}, changed: {}, flags: [] }
	POLICIES.seedEmpire({ state, empire: EMPIRE })
	return state
}

function setPolicy(state: GameState, group: string, option: string) {
	return COMMANDS.apply({ state, command: { kind: "set-policy", empire: EMPIRE, group, option } })
}

function enact(state: GameState, edict: string) {
	return COMMANDS.apply({ state, command: { kind: "enact-edict", empire: EMPIRE, edict } })
}

function month(state: GameState): void {
	ECONOMY.month({ state })
	for (const step of EDICTS.registration.monthlySteps) step({ state })
}

afterAll(() => {
	resetRegistry()
	mkdirSync("stats/starreach", { recursive: true })
	writeFileSync("stats/starreach/policies.json", JSON.stringify(STATS, null, 2))
})

describe("starreach policies", () => {
	let state: GameState

	beforeAll(() => {
		state = game()
	})

	it("extracts the kept policy groups and edicts with the plan's constants", () => {
		const groups = POLICIES_TABLE.groups.map((group) => group.id)
		for (const id of ["trade-policy", "population-controls", "economic-policy", "war-philosophy", "orbital-bombardment", "logistics-policy"]) {
			expect(groups).toContain(id)
		}
		expect(POLICIES_TABLE.constants[0].policyYears).toBe(10)
		expect(EDICTS_TABLE.constants[0]).toEqual({ numTraditionsForEdicts: 49, edictFundBase: 10, edictSizeEffect: 0.01 })
		const costs = new Set(EDICTS_TABLE.edicts.map((edict) => edict.cost.unity).filter((cost) => cost !== undefined))
		expect([...costs].sort((a, b) => a! - b!)).toEqual([5, 10, 15, 20, 30])
		for (const edict of EDICTS_TABLE.edicts) {
			expect(edict.modifiers.length).toBeGreaterThan(0)
			expect(Object.keys({ ...edict.cost, ...edict.upkeep }).length).toBeGreaterThan(0)
		}
		STATS.extracted = {
			groups: groups.length,
			options: POLICIES_TABLE.groups.reduce((sum, group) => sum + group.options.length, 0),
			edicts: EDICTS_TABLE.edicts.length,
			edictsByUnityCost: Object.fromEntries([...costs].map((cost) => [cost, EDICTS_TABLE.edicts.filter((edict) => edict.cost.unity === cost).length])),
		}
	})

	it("every empire starts holding one valid option per available group, and flags follow the held options", () => {
		const held: Record<string, number> = {}
		state.policies.forEach((ledger, empire) => {
			for (const group of POLICIES.groups({ state, empire })) {
				const option = POLICIES.held({ state, empire, group })
				if (option === undefined) continue
				expect(POLICIES.selectable({ state, empire, group }).map((row) => row.id)).toContain(option.id)
				held[`${group.id}/${option.id}`] = (held[`${group.id}/${option.id}`] ?? 0) + 1
			}
			expect(Object.keys(ledger.changed)).toEqual([])
			expect(OFFERS.context({ state, empire }).policyFlags).toEqual(ledger.flags)
		})
		const regular = state.policies[EMPIRE]!
		expect(regular.held["economic-policy"]).toBe("economic-policy-balanced")
		expect(regular.held["population-controls"]).toBe("population-controls-not-allowed")
		expect(regular.flags).toContain("population-controls-not-allowed")
		expect(POLICIES.conversions({ state, empire: EMPIRE })).toEqual({ trade: 0.5, energy: 0.5 })
		const gestalt = state.species.findIndex((_, empire) => ["hive", "machine"].includes(OFFERS.context({ state, empire }).authorityKind))
		if (gestalt >= 0) expect(POLICIES.conversions({ state, empire: gestalt })).toEqual({ trade: 1 })
		STATS.starting = held
	})

	it("a policy change is free the first time, rejected inside 10 years, and accepted after", () => {
		const fresh = game()
		fresh.day = 5
		const refugees = () => MODIFIERS.of({ state: fresh, scope: { kind: "empire", empire: EMPIRE } })["refugee-attraction"] ?? 0
		const before = refugees()
		expect(setPolicy(fresh, "population-controls", "population-controls-allowed").accepted).toBe(true)
		expect(fresh.policies[EMPIRE]!.flags).toContain("population-controls-allowed")
		expect(fresh.policies[EMPIRE]!.flags).not.toContain("population-controls-not-allowed")
		expect(refugees() - before).toBeCloseTo(-0.1, 9)
		fresh.day = 5 + POLICY_DAYS - 1
		expect(setPolicy(fresh, "population-controls", "population-controls-not-allowed")).toEqual({ accepted: false, reason: "policy-cooldown" })
		expect(fresh.policies[EMPIRE]!.held["population-controls"]).toBe("population-controls-allowed")
		fresh.day = 5 + POLICY_DAYS
		expect(setPolicy(fresh, "population-controls", "population-controls-not-allowed").accepted).toBe(true)
		expect(POLICIES.POLICY_DAYS).toBe(POLICY_DAYS)
	})

	it("rejects unknown, unavailable, unchanged and empire-invalid changes", () => {
		const fresh = game()
		expect(setPolicy(fresh, "nonsense", "x")).toEqual({ accepted: false, reason: "unknown-policy" })
		expect(setPolicy(fresh, "trade-policy", "x")).toEqual({ accepted: false, reason: "unknown-option" })
		expect(setPolicy(fresh, "trade-policy", "trade-policy-unity")).toEqual({ accepted: false, reason: "option-unavailable" })
		expect(setPolicy(fresh, "economic-policy", "economic-policy-balanced")).toEqual({ accepted: false, reason: "same-option" })
		expect(COMMANDS.validate({ state: fresh, command: { kind: "set-policy", empire: 99, group: "trade-policy", option: "trade-policy-default" } })).toEqual({
			accepted: false,
			reason: "invalid-empire",
		})
	})

	it("trade policy is a policy group: its option needs the tradition and changes the split", () => {
		const fresh = game()
		fresh.traditions[EMPIRE]!.marks.push(TRADE_TRADITION)
		expect(setPolicy(fresh, "trade-policy", "trade-policy-unity").accepted).toBe(true)
		expect(POLICIES.conversions({ state: fresh, empire: EMPIRE })).toEqual({ trade: 0.5, unity: 0.125 })
		expect(fresh.policies[EMPIRE]!.flags).toContain("trade-conversion-unity")
	})

	it("an empire at war cannot change a group that forbids it", () => {
		const fresh = game()
		const group = POLICIES_TABLE.groups.find((row) => row.id === "diplomatic-stance")!
		const rival = (EMPIRE + 1) % fresh.species.length
		fresh.relations.relations.push({ kind: "war", from: EMPIRE, to: rival, day: fresh.day })
		const other = POLICIES.selectable({ state: fresh, empire: EMPIRE, group }).find((option) => option.id !== fresh.policies[EMPIRE]!.held[group.id])!
		expect(setPolicy(fresh, group.id, other.id)).toEqual({ accepted: false, reason: "policy-locked" })
		fresh.relations.relations = []
		expect(setPolicy(fresh, group.id, other.id).accepted).toBe(true)
	})

	it("the held population-controls flag opens the slow-growth decision and changing it closes it", () => {
		const fresh = game()
		const colony = fresh.colonies.find((row) => row.empire === EMPIRE)!
		const open = () => DECISIONS.available({ state: fresh, colony }).some((row) => row.id === "slow-growth")
		expect(open()).toBe(true)
		expect(setPolicy(fresh, "population-controls", "population-controls-allowed").accepted).toBe(true)
		expect(open()).toBe(false)
		expect(COLONY.totalPops({ groups: colony.groups })).toBeGreaterThan(0)
	})

	it("the AI picks a valid option for each group at the first change and then holds for the cooldown", () => {
		const fresh = game()
		AI_POLICIES.step({ state: fresh })
		const after = JSON.stringify(fresh.policies)
		const logged = fresh.log.length
		AI_POLICIES.step({ state: fresh })
		expect(JSON.stringify(fresh.policies)).toBe(after)
		expect(fresh.log.length).toBe(logged)
		const picks: Record<string, number> = {}
		fresh.policies.forEach((ledger, empire) => {
			for (const group of POLICIES.groups({ state: fresh, empire })) {
				const option = POLICIES.held({ state: fresh, empire, group })
				if (option === undefined) continue
				expect(POLICIES.selectable({ state: fresh, empire, group }).map((row) => row.id)).toContain(option.id)
				picks[`${group.id}/${option.id}`] = (picks[`${group.id}/${option.id}`] ?? 0) + 1
			}
			expect(ledger.flags.length).toBeGreaterThan(0)
		})
		STATS.afterAi = { changes: fresh.log.filter((entry) => entry.kind === "set-policy" && entry.accepted).length, picks }
	})

	it("policies and edicts survive serialization", () => {
		const fresh = game([MORE_FUND])
		setPolicy(fresh, "population-controls", "population-controls-allowed")
		enact(fresh, TIER_ONE)
		const copy = restore(fresh)
		expect(copy.policies).toEqual(fresh.policies)
		expect(copy.edicts).toEqual(fresh.edicts)
	})
})

describe("starreach edicts", () => {
	it("a tier-2 edict costs 20 unity up front and 20 a month at size 100 when the fund is empty", () => {
		const state = game([NO_FUND])
		state.techs[EMPIRE]!.push("decryption-1")
		expect(COST.empireSize({ state, empire: EMPIRE })).toBeLessThanOrEqual(100)
		expect(TRADITIONS.sizePenalty({ state, empire: EMPIRE })).toBe(1)
		expect(EDICTS.fund({ state, empire: EMPIRE })).toBe(0)
		const baseline = game([NO_FUND])
		baseline.techs[EMPIRE]!.push("decryption-1")
		month(baseline)
		const before = state.stockpiles[EMPIRE]!.resources.unity
		expect(enact(state, "bureau-of-espionage").accepted).toBe(true)
		expect(state.stockpiles[EMPIRE]!.resources.unity).toBe(before - 20)
		expect(state.stockpiles[EMPIRE]!.edictUpkeep.unity).toBe(20)
		expect(EDICTS.covered({ state, empire: EMPIRE, row: EDICTS_TABLE.edicts.find((edict) => edict.id === TIER_ONE)! })).toBe(false)
		month(state)
		const netWith = state.stockpiles[EMPIRE]!.net.unity
		expect(netWith).toBeCloseTo(baseline.stockpiles[EMPIRE]!.net.unity - 20, 6)
		expect(enact(state, "bureau-of-espionage")).toEqual({ accepted: false, reason: "edict-active" })
		expect(COMMANDS.apply({ state, command: { kind: "revoke-edict", empire: EMPIRE, edict: "bureau-of-espionage" } }).accepted).toBe(true)
		expect(state.stockpiles[EMPIRE]!.edictUpkeep.unity).toBe(0)
		expect(COMMANDS.apply({ state, command: { kind: "revoke-edict", empire: EMPIRE, edict: "bureau-of-espionage" } })).toEqual({
			accepted: false,
			reason: "edict-not-active",
		})
		STATS.tier2 = { cost: 20, upkeep: 20, netUnityWithout: baseline.stockpiles[EMPIRE]!.net.unity, netUnityWith: netWith }
	})

	it("cost and upkeep scale by 1 + 0.01 x (size - 100) (edict_size_effect); the fund is empire_base 10 plus edict-capacity, times 1 + edict-fund-mult, and pays unity upkeep first", () => {
		const grow: ModifierSource = ({ scope }) => (scope.kind === "empire" ? { "empire-size": 99 } : {})
		const plus250: ModifierSource = ({ scope }) => (scope.kind === "empire" ? { "empire-size": 99, "edict-capacity": 250 } : {})
		const half: ModifierSource = ({ scope }) => (scope.kind === "empire" ? { "empire-size": 99, "edict-fund-mult": 0.5 } : {})
		const state = game([grow])
		const size = COST.empireSize({ state, empire: EMPIRE })
		expect(size).toBeGreaterThan(100)
		const factor = 1 + 0.01 * (size - 100)
		const row = EDICTS_TABLE.edicts.find((edict) => edict.id === TIER_ONE)!
		expect(EDICTS.cost({ state, empire: EMPIRE, row }).unity).toBeCloseTo(10 * factor, 9)
		expect(EDICTS.upkeep({ state, empire: EMPIRE, row }).unity).toBeCloseTo(10 * factor, 9)
		const fund = EDICTS.fund({ state, empire: EMPIRE })
		const mods = MODIFIERS.of({ state, scope: { kind: "empire", empire: EMPIRE } })
		expect(fund).toBeCloseTo(10 + (mods["edict-capacity"] ?? 0), 9)
		expect(EDICTS.fund({ state: game([plus250]), empire: EMPIRE })).toBeCloseTo(fund + 250, 9)
		expect(EDICTS.fund({ state: game([half]), empire: EMPIRE })).toBeCloseTo(fund * 1.5, 9)
		const rich = game([grow, MORE_FUND])
		expect(EDICTS.covered({ state: rich, empire: EMPIRE, row })).toBe(true)
		expect(enact(rich, TIER_ONE).accepted).toBe(true)
		expect(rich.stockpiles[EMPIRE]!.edictUpkeep.unity).toBe(0)
		const poor = game([grow, NO_FUND])
		expect(enact(poor, TIER_ONE).accepted).toBe(true)
		expect(poor.stockpiles[EMPIRE]!.edictUpkeep.unity).toBeCloseTo(10 * factor, 9)
	})

	it("ship edicts show only while a motes stockpile is held; extended shifts follows its tradition", () => {
		const ids = new Set(EDICTS_TABLE.edicts.map((row) => row.id))
		for (const id of ["motes-kinetic", "motes-armor", "crystal-focus", "fuel-gases", "shield-gases", "extended-shifts", "enhanced-surveillance", "covert-analysis-algorithm"]) expect(ids.has(id)).toBe(true)
		const state = game()
		state.techs[EMPIRE]!.push("mine-volatile-motes")
		const motes = EDICTS.enactable({ state, empire: EMPIRE }).map((row) => row.id)
		expect(motes).not.toContain("motes-kinetic")
		state.stockpiles[EMPIRE]!.resources["volatile-particulates"] = 5
		expect(EDICTS.enactable({ state, empire: EMPIRE }).map((row) => row.id)).toContain("motes-kinetic")
	})

	it("the bureaucrat jobs of efficient bureaucracy add 2 edict fund each", () => {
		const state = game()
		const colony = state.colonies.find((entry) => entry.empire === EMPIRE)!
		colony.report.filled.bureaucrat = 5 * 100
		const before = EDICTS.fund({ state, empire: EMPIRE })
		state.governments[EMPIRE]!.civics.push("efficient-bureaucracy")
		MODIFIERS.invalidate()
		expect(EDICTS.fund({ state, empire: EMPIRE })).toBeCloseTo(before + 2 * 5, 6)
	})

	it("council cohesion trends 0.01 a month toward its target and adds up to 0.5 x cohesion to the edict fund", () => {
		const state = game()
		const council = state.council[EMPIRE]!
		const target = COUNCIL_COHESION.target({ state, empire: EMPIRE })
		expect(target).toBeGreaterThanOrEqual(0)
		expect(target).toBeLessThanOrEqual(1)
		council.cohesion = 0
		const base = EDICTS.fund({ state, empire: EMPIRE })
		COUNCIL_COHESION.month({ state, empire: EMPIRE })
		expect(council.cohesion).toBeCloseTo(Math.min(0.01, target), 9)
		council.cohesion = 1
		MODIFIERS.invalidate()
		expect(EDICTS.fund({ state, empire: EMPIRE })).toBeCloseTo(base * 1.5, 6)
	})

	it("rejects unknown, unavailable and unaffordable edicts", () => {
		const state = game()
		expect(enact(state, "nonsense")).toEqual({ accepted: false, reason: "unknown-edict" })
		expect(enact(state, "bureau-of-espionage")).toEqual({ accepted: false, reason: "edict-unavailable" })
		state.stockpiles[EMPIRE]!.resources.unity = 5
		expect(enact(state, TIER_ONE)).toEqual({ accepted: false, reason: "unaffordable" })
		expect(COMMANDS.validate({ state, command: { kind: "enact-edict", empire: 99, edict: TIER_ONE } })).toEqual({ accepted: false, reason: "invalid-empire" })
	})

	it("an edict adds its modifier and a unity deficit revokes the dearest edict first", () => {
		const state = game([NO_FUND])
		state.techs[EMPIRE]!.push("decryption-1")
		expect(enact(state, "bureau-of-espionage").accepted).toBe(true)
		expect(enact(state, TIER_ONE).accepted).toBe(true)
		expect(MODIFIERS.of({ state, scope: { kind: "empire", empire: EMPIRE } })["starbase-capacity"]).toBeGreaterThanOrEqual(2)
		expect(state.stockpiles[EMPIRE]!.edictUpkeep.unity).toBe(30)
		state.stockpiles[EMPIRE]!.resources.unity = 0
		month(state)
		expect(state.stockpiles[EMPIRE]!.deficits.unity).toBe(true)
		expect(state.edicts[EMPIRE]!.active).toEqual(["fortify-the-border"])
		expect(state.stockpiles[EMPIRE]!.edictUpkeep.unity).toBe(10)
		expect(state.log.some((entry) => entry.kind === "revoke-edict" && entry.reason === "unpaid")).toBe(true)
		STATS.deficit = { revoked: "bureau-of-espionage", kept: "fortify-the-border" }
	})

	it("the AI enacts one edict a quarter while the fund covers its unity upkeep, and beyond the fund only from NUM_TRADITIONS_FOR_EDICTS traditions", () => {
		const prepare = (sources: ModifierSource[]) => {
			const state = game(sources)
			state.techs[EMPIRE]!.push("mineral-purification-1", "food-processing-1", "doctrine-fleet-size-1")
			state.stockpiles[EMPIRE]!.resources.unity = 1e6
			state.stockpiles[EMPIRE]!.budget.unity_expenditure_edicts = 1e6
			return state
		}
		const wanted = (state: GameState) => {
			const context = OFFERS.context({ state, empire: EMPIRE })
			return EDICTS.enactable({ state, empire: EMPIRE })
				.map((row) => ({ row, weight: CONDITIONS.weight({ weight: row.weight, context }) }))
				.filter((entry) => entry.weight > 0)
		}
		const poor = prepare([NO_FUND])
		expect(wanted(poor).length).toBeGreaterThan(0)
		expect(TRADITIONS.count({ state: poor, empire: EMPIRE })).toBeLessThan(EDICTS_TABLE.constants[0].numTraditionsForEdicts)
		AI_EDICTS.step({ state: poor })
		expect(poor.edicts[EMPIRE]!.active).toEqual([])
		poor.traditions[EMPIRE]!.taken = TABLES.traditions().traditions.slice(0, EDICTS_TABLE.constants[0].numTraditionsForEdicts).map((row) => row.id)
		AI_EDICTS.step({ state: poor })
		expect(poor.edicts[EMPIRE]!.active.length).toBe(1)

		const state = prepare([MORE_FUND])
		const best = Math.max(...wanted(state).filter((entry) => EDICTS.covered({ state, empire: EMPIRE, row: entry.row })).map((entry) => entry.weight))
		AI_EDICTS.step({ state })
		expect(state.edicts[EMPIRE]!.active.length).toBe(1)
		const chosen = EDICTS_TABLE.edicts.find((row) => row.id === state.edicts[EMPIRE]!.active[0])!
		expect(CONDITIONS.weight({ weight: chosen.weight, context: OFFERS.context({ state, empire: EMPIRE }) })).toBe(best)
		expect(state.stockpiles[EMPIRE]!.edictUpkeep.unity).toBe(0)
		AI_EDICTS.step({ state })
		expect(state.edicts[EMPIRE]!.active.length).toBe(2)
		state.day = DAYS_PER_MONTH
		AI_EDICTS.step({ state })
		expect(state.edicts[EMPIRE]!.active.length).toBe(2)
		state.day = 3 * DAYS_PER_MONTH
		AI_EDICTS.step({ state })
		expect(state.edicts[EMPIRE]!.active.length).toBe(3)
		STATS.aiEdict = { chosen: chosen.id, weight: best, traditions: 0, held: state.edicts[EMPIRE]!.active.length }
	})
})
