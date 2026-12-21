import { mkdirSync, writeFileSync } from "node:fs"
import { afterAll, afterEach, beforeEach, describe, expect, it } from "vitest"
import { CLAIMS } from "@/model/starreach/claims"
import { COMMANDS } from "@/model/starreach/commands"
import type { Command } from "@/model/starreach/commands/types"
import { RESEARCH } from "@/model/starreach/research"
import { RELATIONS } from "@/model/starreach/diplomacy/relations"
import { ACCEPTANCE } from "@/model/starreach/diplomacy/relations/acceptance"
import { ENVOYS } from "@/model/starreach/diplomacy/relations/envoys"
import { OPINION } from "@/model/starreach/diplomacy/relations/opinion"
import { PACTS } from "@/model/starreach/diplomacy/relations/pacts"
import { PERSONALITY } from "@/model/starreach/diplomacy/relations/personality"
import { TRUST } from "@/model/starreach/diplomacy/relations/trust"
import type { PactKind } from "@/model/starreach/diplomacy/relations/types"
import { FLEETS } from "@/model/starreach/fleets"
import { MODIFIERS } from "@/model/starreach/modifiers"
import { STATE } from "@/model/starreach/state"
import type { GameState } from "@/model/starreach/state/types"
import { TABLES } from "@/model/starreach/tables"
import { TICK } from "@/model/starreach/tick"
import { REGISTRY } from "@/model/starreach/tick/registry"
import { bordering, quietGame, restore, spawnShips } from "@/test/starreach/fleets-fixture"

const SEED = "diplomacy-1"
const TABLE = TABLES.diplomacy()
const CONSTANTS = TABLE.constants[0]
const OBSERVED: Record<string, unknown> = {}
const RATES: Record<PactKind, number> = {
	nap: CONSTANTS.monthlyTrustNonAggressionPact,
	"defensive-pact": CONSTANTS.monthlyTrustDefensivePact,
	research: CONSTANTS.monthlyTrustResearchTreaty,
	commercial: CONSTANTS.monthlyTrustCommercialPact,
	migration: CONSTANTS.monthlyTrustMigrationTreaty,
	embassy: CONSTANTS.monthlyTrustEmbassy,
	guarantee: CONSTANTS.monthlyTrustGuarantee,
	waystation: TABLES.nomads().constants[0].monthlyTrustWaystationPact,
}

function apply({ state, command }: { state: GameState; command: Command }): ReturnType<typeof COMMANDS.apply> {
	return COMMANDS.apply({ state, command })
}

function meet({ state, a, b }: { state: GameState; a: number; b: number }): void {
	RELATIONS.meet({ state, a, b })
	bordering({ state, a, b })
}

function calm({ state }: { state: GameState }): void {
	for (const government of state.governments) government.civics = government.civics.filter((civic) => !RELATIONS.GENOCIDAL_CIVICS.includes(civic))
	state.relations.personalities.fill("balanced")
	state.relations.strength.fill(0)
}

function strangers({ state, skip }: { state: GameState; skip: number[] }): [number, number] {
	const count = state.galaxy.homes.length
	for (let a = 0; a < count; a++) {
		for (let b = a + 1; b < count; b++) {
			if (!skip.includes(a) && !skip.includes(b) && !RELATIONS.hasContact({ state, a, b })) return [a, b]
		}
	}
	throw new Error("every pair has met")
}

function unboosted({ state }: { state: GameState }): { empire: number; others: number[] } {
	const empires = Array.from(state.galaxy.homes, (_, empire) => empire)
	const plain = empires.find((empire) => {
		const modifiers = MODIFIERS.of({ state, scope: { kind: "empire", empire } })
		return !modifiers["research-speed:all"] && !modifiers.envoys
	})!
	return { empire: plain, others: empires.filter((empire) => empire !== plain).slice(0, 3) }
}

function monthOf({ state }: { state: GameState }): void {
	RELATIONS.month({ state })
	TRUST.month({ state })
	ENVOYS.month({ state })
	OPINION.month({ state })
	PACTS.month({ state })
}

function recordsOf({ state, holder, target }: { state: GameState; holder: number; target: number }): Record<string, number> {
	return Object.fromEntries(OPINION.records({ state, holder, target }).map((record) => [record.modifier, record.value]))
}

describe("diplomacy", () => {
	let state: GameState

	beforeEach(() => {
		state = quietGame({ seed: SEED, sources: [] })
		calm({ state })
	})

	afterEach(() => {
		REGISTRY.install({ domains: [] })
	})

	afterAll(() => {
		mkdirSync("stats/starreach", { recursive: true })
		writeFileSync("stats/starreach/diplomacy-unit.json", JSON.stringify(OBSERVED, null, 2))
	})

	it("meets empires through surveys of owned systems and shared systems, starting with a new-contact record", () => {
		expect(RELATIONS.hasContact({ state, a: 0, b: 1 })).toBe(false)
		const system = state.galaxy.homes[1]!
		state.knowledge.surveyed[system] = 1
		monthOf({ state })
		expect(RELATIONS.hasContact({ state, a: 0, b: 1 })).toBe(true)
		expect(RELATIONS.hasContact({ state, a: 1, b: 0 })).toBe(true)
		expect(recordsOf({ state, holder: 0, target: 1 })["new-contact"]).toBe(-20)
		expect(recordsOf({ state, holder: 1, target: 0 })["new-contact"]).toBe(-20)
		const [a, b] = strangers({ state, skip: [0, 1] })
		spawnShips({ state, empire: a, system: state.galaxy.homes[b]!, kind: "corvette", count: 1 })
		monthOf({ state })
		expect(RELATIONS.hasContact({ state, a, b })).toBe(true)
		expect(recordsOf({ state, holder: 0, target: 1 })["new-contact"]).toBe(-20 + 2)
		OBSERVED.contactRule = "survey of an owned system, or fleets in one system"
	})

	it("moves trust 0.5 a month under a non-aggression pact, stops at 75, and drifts down at -0.25 with no relation", () => {
		meet({ state, a: 0, b: 1 })
		RELATIONS.add({ state, kind: "nap", from: 0, to: 1 })
		TRUST.month({ state })
		expect(TRUST.of({ state, holder: 0, target: 1 })).toBeCloseTo(0.5, 10)
		expect(TRUST.of({ state, holder: 1, target: 0 })).toBeCloseTo(0.5, 10)
		for (let i = 0; i < 400; i++) TRUST.month({ state })
		expect(TRUST.of({ state, holder: 0, target: 1 })).toBe(CONSTANTS.maxTrustNap)
		RELATIONS.remove({ state, kind: "nap", from: 1, to: 0 })
		TRUST.month({ state })
		expect(TRUST.of({ state, holder: 0, target: 1 })).toBeCloseTo(75 - 0.25, 10)
		for (let i = 0; i < 400; i++) TRUST.month({ state })
		expect(TRUST.of({ state, holder: 0, target: 1 })).toBe(0)
		OBSERVED.napTrustCap = CONSTANTS.maxTrustNap
	})

	it("sums the monthly trust of every relation held and caps it at the best relation's maximum", () => {
		meet({ state, a: 0, b: 1 })
		for (const kind of ["research", "commercial", "embassy"] as const) RELATIONS.add({ state, kind, from: 0, to: 1 })
		TRUST.month({ state })
		expect(TRUST.of({ state, holder: 0, target: 1 })).toBeCloseTo(RATES.research + RATES.commercial + RATES.embassy, 10)
		for (let i = 0; i < 600; i++) TRUST.month({ state })
		expect(TRUST.of({ state, holder: 0, target: 1 })).toBe(CONSTANTS.maxTrustMin)
		RELATIONS.add({ state, kind: "defensive-pact", from: 0, to: 1 })
		for (let i = 0; i < 600; i++) TRUST.month({ state })
		expect(TRUST.of({ state, holder: 0, target: 1 })).toBe(CONSTANTS.maxTrustDefensivePact)
		RELATIONS.add({ state, kind: "war", from: 0, to: 1 })
		TRUST.month({ state })
		expect(TRUST.of({ state, holder: 0, target: 1 })).toBeCloseTo(100 - 2 + RATES["defensive-pact"] + RATES.research + RATES.commercial + RATES.embassy, 10)
	})

	it("computes opinion as the sum of active records plus trust, decaying events and stacking accumulative ones", () => {
		meet({ state, a: 0, b: 1 })
		state.relations.trust[RELATIONS.index({ state, holder: 0, target: 1 })] = 12
		OPINION.add({ state, holder: 0, target: 1, modifier: "insult" })
		expect(OPINION.of({ state, holder: 0, target: 1 })).toBe(12 - 200)
		OPINION.add({ state, holder: 0, target: 1, modifier: "broke-defensive-pact" })
		OPINION.add({ state, holder: 0, target: 1, modifier: "broke-defensive-pact" })
		expect(recordsOf({ state, holder: 0, target: 1 })["broke-defensive-pact"]).toBe(-200)
		OPINION.add({ state, holder: 0, target: 1, modifier: "insult" })
		expect(recordsOf({ state, holder: 0, target: 1 }).insult).toBe(-200)
		const total = OPINION.records({ state, holder: 0, target: 1 }).reduce((sum, record) => sum + record.value, 0)
		expect(OPINION.of({ state, holder: 0, target: 1 })).toBe(total + 12)
		expect(OPINION.of({ state, holder: 1, target: 0 })).toBe(0)
		OPINION.month({ state })
		expect(recordsOf({ state, holder: 0, target: 1 }).insult).toBe(-198)
		expect(recordsOf({ state, holder: 0, target: 1 })["broke-defensive-pact"]).toBe(-198)
		for (let i = 0; i < 120; i++) OPINION.month({ state })
		expect(recordsOf({ state, holder: 0, target: 1 }).insult).toBeUndefined()
		OBSERVED.insultMonthsToFade = 100
	})

	it("derives opinion records from facts and refreshes them every month", () => {
		meet({ state, a: 0, b: 1 })
		state.governments[0]!.ethics = ["devout"]
		state.governments[1]!.ethics = ["rational"]
		RELATIONS.add({ state, kind: "war", from: 0, to: 1 })
		RELATIONS.add({ state, kind: "rival", from: 0, to: 1 })
		RELATIONS.add({ state, kind: "guarantee", from: 1, to: 0 })
		RELATIONS.add({ state, kind: "closed-borders", from: 1, to: 0 })
		RELATIONS.add({ state, kind: "defensive-pact", from: 0, to: 1 })
		OPINION.month({ state })
		const ours = recordsOf({ state, holder: 0, target: 1 })
		expect(ours.war).toBe(-50)
		expect(ours.rivalry).toBe(-100)
		expect(ours.guarantee).toBe(10)
		expect(ours["closed-borders"]).toBe(-20)
		expect(ours["defensive-pact"]).toBe(20)
		expect(ours.ethics).toBe(-10)
		const theirs = recordsOf({ state, holder: 1, target: 0 })
		expect(theirs["declared-rival"]).toBe(-100)
		expect(theirs.guarantee).toBeUndefined()
		RELATIONS.remove({ state, kind: "war", from: 0, to: 1 })
		OPINION.month({ state })
		expect(recordsOf({ state, holder: 0, target: 1 }).war).toBeUndefined()
		state.claims.push({ claimant: 1, system: state.galaxy.homes[0]!, owner: 0, day: 0, cost: 50 })
		OPINION.month({ state })
		expect(recordsOf({ state, holder: 0, target: 1 })["claims-on-us"]).toBe(-5)
		expect(recordsOf({ state, holder: 1, target: 0 })["their-claims"]).toBe(-5)
	})

	it("scores each pact with its own opinion factor", () => {
		meet({ state, a: 0, b: 1 })
		const actions = ["nap", "defensive-pact", "research", "commercial", "migration", "embassy"] as const
		OPINION.setRecord({ state, holder: 1, target: 0, modifier: "gift", value: 10 })
		const base = Object.fromEntries(actions.map((action) => [action, ACCEPTANCE.score({ state, action, actor: 0, recipient: 1, existing: false })]))
		OPINION.setRecord({ state, holder: 1, target: 0, modifier: "gift", value: 30 })
		for (const action of actions) {
			const row = TABLE.actions.find((entry) => entry.id === action)!
			const raised = ACCEPTANCE.score({ state, action, actor: 0, recipient: 1, existing: false })
			expect(raised - base[action]!).toBeCloseTo(row.opinionFactor * 20, 10)
		}
		const factors = Object.fromEntries(TABLE.actions.map((row) => [row.id, row.opinionFactor]))
		expect(factors).toMatchObject({ federation: 0.1, "defensive-pact": 0.2, nap: 0.2, embassy: 0.5, research: 0.4, commercial: 0.4, migration: 0.5 })
		OBSERVED.opinionFactors = factors
	})

	it("accepts a proposal only when the score is positive, and gates pacts behind contact, peace, an embassy and non-genocidal parties", () => {
		const pact = { kind: "propose-pact", empire: 0, target: 1, pact: "nap" } as const
		expect(apply({ state, command: pact })).toEqual({ accepted: false, reason: "no-contact" })
		meet({ state, a: 0, b: 1 })
		expect(apply({ state, command: pact })).toEqual({ accepted: false, reason: "no-embassy" })
		OPINION.setRecord({ state, holder: 1, target: 0, modifier: "gift", value: 60 })
		expect(apply({ state, command: { kind: "propose-pact", empire: 0, target: 1, pact: "embassy" } }).accepted).toBe(true)
		expect(RELATIONS.holds({ state, kind: "embassy", from: 0, to: 1 })).toBe(true)
		expect(RELATIONS.holds({ state, kind: "embassy", from: 1, to: 0 })).toBe(false)
		expect(apply({ state, command: { kind: "propose-pact", empire: 0, target: 1, pact: "embassy" } })).toEqual({ accepted: false, reason: "already-held" })
		state.relations.personalities[1] = "honorbound-warriors"
		expect(PERSONALITY.of({ state, empire: 1 }).napAcceptance).toBe(-100)
		expect(ACCEPTANCE.evaluate({ state, action: "nap", actor: 0, recipient: 1 }).score).toBeLessThan(0)
		expect(apply({ state, command: pact })).toEqual({ accepted: false, reason: "refused" })
		state.relations.personalities[1] = "balanced"
		expect(apply({ state, command: pact }).accepted).toBe(true)
		expect(RELATIONS.holds({ state, kind: "nap", from: 1, to: 0 })).toBe(true)
		RELATIONS.add({ state, kind: "war", from: 0, to: 1 })
		expect(apply({ state, command: { kind: "propose-pact", empire: 0, target: 1, pact: "research" } })).toEqual({ accepted: false, reason: "at-war" })
		RELATIONS.remove({ state, kind: "war", from: 0, to: 1 })
		state.governments[1]!.civics = ["fanatic-purifiers"]
		expect(apply({ state, command: { kind: "propose-pact", empire: 0, target: 1, pact: "research" } })).toEqual({ accepted: false, reason: "genocidal" })
	})

	it("breaks a pact with an opinion record against the breaker", () => {
		meet({ state, a: 0, b: 1 })
		RELATIONS.add({ state, kind: "defensive-pact", from: 0, to: 1 })
		expect(apply({ state, command: { kind: "break-pact", empire: 0, target: 1, pact: "nap" } })).toEqual({ accepted: false, reason: "not-held" })
		expect(apply({ state, command: { kind: "break-pact", empire: 0, target: 1, pact: "defensive-pact" } }).accepted).toBe(true)
		expect(RELATIONS.holds({ state, kind: "defensive-pact", from: 0, to: 1 })).toBe(false)
		expect(recordsOf({ state, holder: 1, target: 0 })["broke-defensive-pact"]).toBe(-100)
	})

	it("calls defensive-pact partners and guarantors into a war declared on their ally", () => {
		for (const other of [1, 2, 3, 4]) meet({ state, a: 0, b: other })
		RELATIONS.add({ state, kind: "defensive-pact", from: 1, to: 2 })
		RELATIONS.add({ state, kind: "guarantee", from: 3, to: 2 })
		RELATIONS.add({ state, kind: "defensive-pact", from: 2, to: 4 })
		RELATIONS.add({ state, kind: "defensive-pact", from: 0, to: 2 })
		expect(RELATIONS.callToArms({ state, attacker: 0, defender: 2 })).toEqual([1, 3, 4])
		expect(RELATIONS.callToArms({ state, attacker: 1, defender: 2 })).toEqual([0, 3, 4])
		expect(RELATIONS.callToArms({ state, attacker: 3, defender: 0 })).toEqual([2])
		OBSERVED.callToArms = RELATIONS.callToArms({ state, attacker: 0, defender: 2 })
	})

	it("moves 10 % of a partner's trade production through a commercial pact", () => {
		TICK.advance({ state, days: 2 * TICK.DAYS_PER_MONTH })
		const [A, B] = [1, 4]
		const own = (empire: number) => state.stockpiles[empire]!.tradeProduced - state.stockpiles[empire]!.pactTradeIncome
		expect(own(A)).toBeGreaterThan(0)
		expect(own(B)).toBeGreaterThan(0)
		expect(PACTS.commercialIncome({ state, empire: A })).toBe(0)
		meet({ state, a: A, b: B })
		RELATIONS.add({ state, kind: "commercial", from: A, to: B })
		expect(CONSTANTS.commercialPactsIncomePercentage).toBe(0.1)
		const base0 = own(A)
		const base1 = own(B)
		PACTS.month({ state })
		expect(state.stockpiles[A]!.pactTradeIncome).toBeCloseTo(0.1 * base1, 10)
		expect(state.stockpiles[B]!.pactTradeIncome).toBeCloseTo(0.1 * base0, 10)
		expect(state.stockpiles[2]!.pactTradeIncome).toBe(0)
		TICK.advance({ state, days: TICK.DAYS_PER_MONTH })
		expect(state.stockpiles[A]!.pactTradeIncome / (0.1 * own(B))).toBeCloseTo(1, 1)
		expect(state.stockpiles[A]!.tradeProduced).toBeGreaterThan(own(A))
		OBSERVED.commercialIncome = { base0, base1, income0: state.stockpiles[A]!.pactTradeIncome, income1: state.stockpiles[B]!.pactTradeIncome }
	})

	it("adds 25 % research speed per agreement partner that already knows the technology", () => {
		const { empire, others } = unboosted({ state })
		meet({ state, a: empire, b: others[0]! })
		const speed = () => RESEARCH.speed({ state, empire, area: "physics" })
		state.research[empire]!.areas.physics.current = "fusion-power"
		for (const other of others) state.techs[other] = state.techs[other]!.filter((id) => id !== "fusion-power")
		const base = speed()
		RELATIONS.add({ state, kind: "research", from: empire, to: others[0]! })
		RELATIONS.add({ state, kind: "research", from: empire, to: others[1]! })
		MODIFIERS.invalidate()
		expect(speed()).toBeCloseTo(base, 10)
		state.techs[others[0]!]!.push("fusion-power")
		expect(speed()).toBeCloseTo(base + 0.25, 10)
		state.techs[others[1]!]!.push("fusion-power")
		expect(speed()).toBeCloseTo(base + 0.5, 10)
	})

	it("lets envoys improve (x3 with an embassy) or harm relations up to their caps, then fade", () => {
		const { empire, others } = unboosted({ state })
		const [first, second, third] = others as [number, number, number]
		for (const other of others) meet({ state, a: empire, b: other })
		expect(ENVOYS.capacity({ state, empire })).toBe(2)
		expect(apply({ state, command: { kind: "assign-envoy", empire, target: first, mode: "improve" } }).accepted).toBe(true)
		expect(apply({ state, command: { kind: "assign-envoy", empire, target: second, mode: "harm" } }).accepted).toBe(true)
		expect(apply({ state, command: { kind: "assign-envoy", empire, target: third, mode: "improve" } })).toEqual({ accepted: false, reason: "no-envoy" })
		monthOf({ state })
		expect(recordsOf({ state, holder: first, target: empire }).envoy).toBeCloseTo(0.25, 10)
		expect(recordsOf({ state, holder: second, target: empire }).envoy).toBeCloseTo(-0.5, 10)
		RELATIONS.add({ state, kind: "embassy", from: empire, to: first })
		monthOf({ state })
		expect(recordsOf({ state, holder: first, target: empire }).envoy).toBeCloseTo(0.25 + 0.75, 10)
		for (let i = 0; i < 400; i++) monthOf({ state })
		expect(recordsOf({ state, holder: first, target: empire }).envoy).toBe(CONSTANTS.envoyImproveRelationMax)
		expect(recordsOf({ state, holder: second, target: empire }).envoy).toBe(CONSTANTS.envoyHarmRelationMin)
		apply({ state, command: { kind: "recall-envoy", empire, target: first } })
		monthOf({ state })
		expect(recordsOf({ state, holder: first, target: empire }).envoy).toBe(CONSTANTS.envoyImproveRelationMax - CONSTANTS.envoyRelationEffectDecay)
	})

	it("allows a rival only against a hostile or hated empire, within the slot limit, and ends it after the minimum years", () => {
		meet({ state, a: 0, b: 1 })
		meet({ state, a: 0, b: 2 })
		const rival = (target: number) => apply({ state, command: { kind: "declare-rival", empire: 0, target } })
		expect(rival(1)).toEqual({ accepted: false, reason: "opinion-too-high" })
		apply({ state, command: { kind: "assign-envoy", empire: 0, target: 1, mode: "harm" } })
		expect(rival(1).accepted).toBe(true)
		expect(rival(1)).toEqual({ accepted: false, reason: "already-held" })
		apply({ state, command: { kind: "assign-envoy", empire: 0, target: 2, mode: "harm" } })
		expect(rival(2).accepted).toBe(true)
		const [, , , third, fourth] = Array.from(state.galaxy.homes, (_, empire) => empire)
		RELATIONS.add({ state, kind: "rival", from: 0, to: third! })
		expect(RELATIONS.rivalsOf({ state, empire: 0 }).length).toBe(CONSTANTS.maxRivalriesBase)
		meet({ state, a: 0, b: fourth! })
		apply({ state, command: { kind: "recall-envoy", empire: 0, target: 1 } })
		apply({ state, command: { kind: "assign-envoy", empire: 0, target: fourth!, mode: "harm" } })
		expect(rival(fourth!)).toEqual({ accepted: false, reason: "rival-slots-full" })
		RELATIONS.remove({ state, kind: "rival", from: 0, to: third! })
		RELATIONS.remove({ state, kind: "rival", from: 0, to: 2 })
		const end = { kind: "end-rivalry", empire: 0, target: 1 } as const
		expect(apply({ state, command: end })).toEqual({ accepted: false, reason: "too-soon" })
		state.day += CONSTANTS.minRivalYears * 360
		expect(apply({ state, command: end }).accepted).toBe(true)
		expect(RELATIONS.rivalsOf({ state, empire: 0 })).toEqual([])
	})

	it("insults only a hated empire and costs the target its trust and opinion", () => {
		meet({ state, a: 0, b: 1 })
		const insult = { kind: "insult", empire: 0, target: 1 } as const
		expect(apply({ state, command: insult })).toEqual({ accepted: false, reason: "opinion-too-high" })
		RELATIONS.add({ state, kind: "war", from: 0, to: 1 })
		state.relations.trust[RELATIONS.index({ state, holder: 1, target: 0 })] = 20
		expect(apply({ state, command: insult }).accepted).toBe(true)
		expect(recordsOf({ state, holder: 1, target: 0 }).insult).toBe(-200)
		expect(TRUST.of({ state, holder: 1, target: 0 })).toBe(15)
	})

	it("closes borders to fleets of the closed-on empire except in war", () => {
		const home = state.galaxy.homes[1]!
		const fleet = spawnShips({ state, empire: 0, system: state.galaxy.homes[0]!, kind: "corvette", count: 1 })
		meet({ state, a: 0, b: 1 })
		expect(FLEETS.plan({ state, fleet, stops: [home] })).not.toBeNull()
		expect(apply({ state, command: { kind: "close-borders", empire: 1, target: 0 } }).accepted).toBe(true)
		expect(apply({ state, command: { kind: "close-borders", empire: 1, target: 0 } })).toEqual({ accepted: false, reason: "already-held" })
		expect(FLEETS.plan({ state, fleet, stops: [home] })).toBeNull()
		expect(recordsOf({ state, holder: 0, target: 1 })["closed-borders"]).toBeUndefined()
		OPINION.month({ state })
		expect(recordsOf({ state, holder: 0, target: 1 })["closed-borders"]).toBe(-20)
		RELATIONS.add({ state, kind: "war", from: 0, to: 1 })
		expect(FLEETS.plan({ state, fleet, stops: [home] })).not.toBeNull()
		RELATIONS.remove({ state, kind: "war", from: 0, to: 1 })
		expect(apply({ state, command: { kind: "open-borders", empire: 1, target: 0 } }).accepted).toBe(true)
		expect(FLEETS.plan({ state, fleet, stops: [home] })).not.toBeNull()
	})

	it("discounts claims against a rival by 20 %", () => {
		const costOf = (empire: number, system: number) => CLAIMS.cost({ state, empire, system })
		const others = state.galaxy.homes.map((_, empire) => empire).filter((empire) => empire !== 0 && state.galaxy.systemOwner[state.galaxy.homes[empire]!] === empire)
		const rival = others.reduce((best, empire) => (costOf(0, state.galaxy.homes[empire]!) < costOf(0, state.galaxy.homes[best]!) ? empire : best))
		const bystander = others.find((empire) => empire !== rival)!
		const target = state.galaxy.homes[rival]!
		const normal = costOf(0, target)
		expect(normal * 0.8).toBeLessThan(CLAIMS.CLAIM_COST_MAX)
		const untouched = costOf(bystander, target)
		RELATIONS.add({ state, kind: "rival", from: 0, to: rival })
		expect(CLAIMS.CLAIM_COST_RIVAL_DISCOUNT).toBe(-0.2)
		expect(costOf(0, target)).toBeCloseTo(normal * 0.8, 10)
		expect(costOf(bystander, target)).toBe(untouched)
		OBSERVED.rivalClaimCost = { normal, rival: normal * 0.8 }
	})

	it("rolls a personality per empire from rows whose conditions hold, deterministically and surviving a save", () => {
		const ids = new Set(TABLE.personalities.map((row) => row.id).concat(TABLE.fallbackPersonality[0].id, TABLE.fallenPersonalities.map((row) => row.id)))
		expect(state.relations.personalities.length).toBe(state.galaxy.homes.length)
		const rolled = quietGame({ seed: SEED, sources: [] })
		const again = quietGame({ seed: SEED, sources: [] })
		expect(again.relations.personalities).toEqual(rolled.relations.personalities)
		expect(rolled.relations.personalities.some((id) => id !== "balanced")).toBe(true)
		for (const id of rolled.relations.personalities) expect(ids.has(id)).toBe(true)
		expect(restore(rolled).relations.personalities).toEqual(rolled.relations.personalities)
		expect(STATE.hash(restore(rolled))).toBe(STATE.hash(rolled))
		OBSERVED.personalities = rolled.relations.personalities
	})

	it("breaks a pact an empire values below the break threshold and keeps ones above it", () => {
		meet({ state, a: 0, b: 1 })
		RELATIONS.add({ state, kind: "nap", from: 0, to: 1 })
		state.relations.personalities[0] = "balanced"
		const kept = ACCEPTANCE.score({ state, action: "nap", actor: 1, recipient: 0, existing: true })
		expect(kept).toBeGreaterThan(CONSTANTS.diploBreakThreshold)
		OPINION.setRecord({ state, holder: 0, target: 1, modifier: "grudge", value: -500 })
		const broken = ACCEPTANCE.score({ state, action: "nap", actor: 1, recipient: 0, existing: true })
		expect(broken).toBeLessThan(CONSTANTS.diploBreakThreshold)
	})
})
