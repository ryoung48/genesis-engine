import { afterEach, beforeEach, describe, expect, it } from "vitest"
import { AI_BUDGET_CONDITIONS } from "@/model/starreach/ai/budget/conditions"
import { COMMANDS } from "@/model/starreach/commands"
import { RELATIONS } from "@/model/starreach/diplomacy/relations"
import { ACCEPTANCE } from "@/model/starreach/diplomacy/relations/acceptance"
import { OPINION } from "@/model/starreach/diplomacy/relations/opinion"
import { THREAT } from "@/model/starreach/diplomacy/threat"
import { THREAT_CONQUEST } from "@/model/starreach/diplomacy/threat/conquest"
import { PERSONALITY } from "@/model/starreach/diplomacy/relations/personality"
import type { GameState } from "@/model/starreach/state/types"
import { TABLES } from "@/model/starreach/tables"
import { REGISTRY } from "@/model/starreach/tick/registry"
import { WAR_PEACE } from "@/model/starreach/war/peace"
import { quietGame } from "@/test/starreach/fleets-fixture"

const SEED = "threat-1"
const CONSTANTS = TABLES.diplomacy().constants[0]
const SUBJUGATION = TABLES.war().warGoals.find((row) => row.id === "subjugation")!
const A = 0
const B = 1
const C = 2
const D = 3

function calm({ state }: { state: GameState }): void {
	for (const government of state.governments) government.civics = government.civics.filter((civic) => !RELATIONS.GENOCIDAL_CIVICS.includes(civic))
	state.relations.personalities.fill("balanced")
	state.relations.strength.fill(0)
}

describe("threat", () => {
	let state: GameState

	beforeEach(() => {
		state = quietGame({ seed: SEED, sources: [] })
		calm({ state })
	})

	afterEach(() => {
		REGISTRY.install({ domains: [] })
	})

	it("holds the file constants and sizes its matrix to every empire, including ones added later", () => {
		expect(CONSTANTS.threatDecay).toBe(-0.25)
		expect(CONSTANTS.threatPlanetMult).toBe(8)
		expect(CONSTANTS.threatStarbaseMult).toBe(4)
		expect(CONSTANTS.threatSystemMult).toBe(2)
		const count = state.galaxy.homes.length
		expect(state.relations.threat.length).toBe(count * count)
		THREAT.add({ state, holder: B, source: A, amount: 7 })
		RELATIONS.grow({ state })
		const next = state.relations.strength.length
		expect(state.relations.threat.length).toBe(next * next)
		expect(state.relations.threat[B * next + A]).toBe(7)
	})

	it("decays 0.25 a month to a floor of zero and has no cap", () => {
		THREAT.add({ state, holder: B, source: A, amount: 500 })
		expect(THREAT.of({ state, holder: B, source: A })).toBe(500)
		THREAT.month({ state })
		expect(THREAT.of({ state, holder: B, source: A })).toBe(499.75)
		THREAT.add({ state, holder: C, source: A, amount: 0.3 })
		THREAT.month({ state })
		THREAT.month({ state })
		expect(THREAT.of({ state, holder: C, source: A })).toBe(0)
		THREAT.add({ state, holder: C, source: A, amount: -5 })
		expect(THREAT.of({ state, holder: C, source: A })).toBe(0)
	})

	it("reads the highest threat against an empire for the AI budget trigger", () => {
		THREAT.add({ state, holder: B, source: A, amount: 25 })
		THREAT.add({ state, holder: B, source: C, amount: 60 })
		expect(THREAT.highest({ state, empire: B })).toBe(60)
		expect(THREAT.highest({ state, empire: A })).toBe(0)
		const facts = AI_BUDGET_CONDITIONS.facts({ state, empire: B })
		expect(AI_BUDGET_CONDITIONS.holds({ facts, condition: { op: "threat", cmp: ">", value: 20 } })).toBe(true)
		expect(AI_BUDGET_CONDITIONS.holds({ facts, condition: { op: "threat", cmp: "<", value: 50 } })).toBe(false)
	})

	it("turns threat into a negative opinion and shared threat into a positive one", () => {
		RELATIONS.meet({ state, a: A, b: B })
		RELATIONS.meet({ state, a: A, b: C })
		RELATIONS.meet({ state, a: B, b: C })
		THREAT.add({ state, holder: B, source: A, amount: 30 })
		THREAT.add({ state, holder: B, source: D, amount: 40 })
		THREAT.add({ state, holder: A, source: D, amount: 20 })
		expect(THREAT.shared({ state, a: A, b: B })).toBe(Math.max(0, 20 - CONSTANTS.threatSharedThreatReduction * 30))
		THREAT.add({ state, holder: C, source: D, amount: 10 })
		THREAT.add({ state, holder: B, source: C, amount: 0 })
		expect(THREAT.shared({ state, a: B, b: C })).toBe(10)
		OPINION.month({ state })
		const toward = (holder: number, target: number) => Object.fromEntries(OPINION.records({ state, holder, target }).map((record) => [record.modifier, record.value]))
		expect(toward(B, A).threat).toBe(-30)
		expect(toward(B, C)["mutual-threat"]).toBe(10 * CONSTANTS.sharedThreatMult)
	})

	it("adds shared threat to pact acceptance and subtracts threat from migration acceptance", () => {
		RELATIONS.meet({ state, a: A, b: B })
		THREAT.add({ state, holder: A, source: D, amount: 40 })
		THREAT.add({ state, holder: B, source: D, amount: 40 })
		const before = ACCEPTANCE.score({ state, action: "federation", actor: A, recipient: B, existing: false })
		state.relations.threat.fill(0)
		const none = ACCEPTANCE.score({ state, action: "federation", actor: A, recipient: B, existing: false })
		expect(before - none).toBeGreaterThan(0)
		THREAT.add({ state, holder: A, source: D, amount: 40 })
		THREAT.add({ state, holder: B, source: D, amount: 40 })
		const rise = ACCEPTANCE.score({ state, action: "federation", actor: A, recipient: B, existing: false }) - none
		expect(rise).toBeCloseTo(0.25 * 40, 6)
		state.relations.threat.fill(0)
		const calmScore = ACCEPTANCE.score({ state, action: "migration", actor: A, recipient: B, existing: false })
		THREAT.add({ state, holder: B, source: A, amount: 20 })
		expect(ACCEPTANCE.score({ state, action: "migration", actor: A, recipient: B, existing: false }) - calmScore).toBeCloseTo(-0.5 * 20, 6)
	})

	it("raises the victim's threat on a subjugation peace by the realm's worth and the file amounts, and spreads a share to observers who know both sides", () => {
		RELATIONS.meet({ state, a: A, b: B })
		RELATIONS.meet({ state, a: C, b: A })
		RELATIONS.meet({ state, a: C, b: B })
		RELATIONS.meet({ state, a: D, b: A })
		const declared = COMMANDS.apply({ state, command: { kind: "declare-war", empire: A, target: B, goal: "subjugation" } })
		expect(declared.accepted).toBe(true)
		const war = state.wars.active[0]!
		const realm: number[] = []
		state.galaxy.systemOwner.forEach((owner, system) => {
			if (owner === B) realm.push(system)
		})
		const worth = THREAT_CONQUEST.worth({ state, victim: B, systems: realm })
		expect(worth).toBeGreaterThan(0)
		WAR_PEACE.settle({ state, war, winner: "attackers", how: "agreed" })
		const own = PERSONALITY.of({ state, empire: B }).threatModifier
		expect(THREAT.of({ state, holder: B, source: A })).toBeCloseTo(SUBJUGATION.threatOnAccept + worth * SUBJUGATION.threatMultiplier * own * CONSTANTS.threatOpinionMax, 6)
		const observed = THREAT.of({ state, holder: C, source: A })
		expect(observed).toBeGreaterThan(0)
		expect(observed).toBeLessThan(THREAT.of({ state, holder: B, source: A }))
		expect(THREAT.of({ state, holder: D, source: A })).toBe(0)
		expect(THREAT.of({ state, holder: A, source: B })).toBe(0)
	})

	it("scales an observer's threat by 1 / (1 + 0.01 x border range in map units)", () => {
		RELATIONS.meet({ state, a: C, b: A })
		RELATIONS.meet({ state, a: C, b: B })
		const feel = (range: number) => {
			state.relations.range[RELATIONS.index({ state, holder: C, target: A })] = range
			state.relations.threat.fill(0)
			THREAT_CONQUEST.spread({ state, victim: B, source: A, worth: 100, multiplier: 1 })
			return THREAT.of({ state, holder: C, source: A })
		}
		const bordering = feel(0)
		expect(bordering).toBeGreaterThan(0)
		expect(feel(300)).toBeCloseTo(bordering / (1 + CONSTANTS.threatDistanceFactor * 300), 6)
	})
})
