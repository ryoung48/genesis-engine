import { mkdirSync, writeFileSync } from "node:fs"
import { afterAll, afterEach, beforeEach, describe, expect, it } from "vitest"
import { AI_FEDERATIONS } from "@/model/starreach/ai/federations"
import { COMMANDS } from "@/model/starreach/commands"
import type { Command } from "@/model/starreach/commands/types"
import { COHESION } from "@/model/starreach/diplomacy/federations/cohesion"
import { LAW_RULES } from "@/model/starreach/diplomacy/federations/laws/rules"
import { FEDERATION_PERKS } from "@/model/starreach/diplomacy/federations/perks"
import { FEDERATIONS } from "@/model/starreach/diplomacy/federations"
import { RELATIONS } from "@/model/starreach/diplomacy/relations"
import { OPINION } from "@/model/starreach/diplomacy/relations/opinion"
import { MODIFIERS } from "@/model/starreach/modifiers"
import { OFFERS } from "@/model/starreach/research/offers"
import { STATE } from "@/model/starreach/state"
import type { GameState } from "@/model/starreach/state/types"
import { TABLES } from "@/model/starreach/tables"
import { REGISTRY } from "@/model/starreach/tick/registry"
import { calm, federate, friends } from "@/test/starreach/federations-fixture"
import { quietGame, restore } from "@/test/starreach/fleets-fixture"

const SEED = "federations-1"
const TABLE = TABLES.federations()
const CONSTANTS = TABLE.constants[0]
const DIPLOMACY = TABLES.diplomacy()
const OBSERVED: Record<string, unknown> = {}
const MONTH_DAYS = 30
const YEAR_DAYS = 360

function apply({ state, command }: { state: GameState; command: Command }): ReturnType<typeof COMMANDS.apply> {
	return COMMANDS.apply({ state, command })
}

function monthly({ state }: { state: GameState }): void {
	for (const step of FEDERATIONS.registration.monthlySteps) step({ state })
}

function empireModifiers({ state, empire }: { state: GameState; empire: number }): Record<string, number | undefined> {
	MODIFIERS.invalidate()
	return MODIFIERS.of({ state, scope: { kind: "empire", empire } })
}

function allowHegemony({ state, empire }: { state: GameState; empire: number }): void {
	state.governments[empire]!.ethics = ["order"]
}

describe("federations", () => {
	let state: GameState

	beforeEach(() => {
		state = quietGame({ seed: SEED, sources: [] })
		calm({ state })
		for (const government of state.governments) government.ethics = ["open"]
	})

	afterEach(() => {
		REGISTRY.install({ domains: [] })
	})

	afterAll(() => {
		mkdirSync("stats/starreach", { recursive: true })
		writeFileSync("stats/starreach/federations-unit.json", JSON.stringify(OBSERVED, null, 2))
	})

	it("loads the six types an empire can form and the event-only loyalists, five levels at 1200 / 2400 / 4800 / 9600 experience, and the cohesion constants from the defines", () => {
		expect(TABLE.types.map((row) => row.id)).toEqual(["standard", "trade", "research", "military", "hegemony", "spiritualist", "imperial-loyalists"])
		expect(TABLE.types.filter((row) => row.eventOnly).map((row) => row.id)).toEqual(["imperial-loyalists"])
		for (const row of TABLE.types.filter((type) => !type.eventOnly)) expect(row.levels.map((level) => level.experience)).toEqual([1200, 2400, 4800, 9600, null])
		expect(CONSTANTS).toMatchObject({
			federationBaseCohesion: 5,
			federationMembersPenalty: -0.25,
			federationCohesionRange: 100,
			federationCohesionToXp: 0.1,
			federationJoinCohesionPenalty: -100,
			federationLeaveCohesionPenalty: -100,
			federationProposeThreshold: 125,
			federationLawSupportThreshold: 50,
			federationVoteResubmitDelay: 180,
			failedVote: -10,
			failedVoteHalfPrice: -5,
		})
		OBSERVED.constants = CONSTANTS
	})

	it("forms a federation only from a defensive pact, a type the founder's ethics allow and a positive acceptance score", () => {
		const form = (type: string) => apply({ state, command: { kind: "form-federation", empire: 0, partner: 1, type } })
		RELATIONS.meet({ state, a: 0, b: 1 })
		expect(form("standard")).toEqual({ accepted: false, reason: "no-defensive-pact" })
		friends({ state, a: 0, b: 1 })
		expect(form("nonsense")).toEqual({ accepted: false, reason: "unknown-federation-type" })
		expect(form("military")).toEqual({ accepted: false, reason: "type-not-allowed" })
		const refuser = DIPLOMACY.personalities.find((row) => row.federationAcceptance <= -1000)!
		state.relations.personalities[1] = refuser.id
		expect(form("standard")).toEqual({ accepted: false, reason: "refused" })
		state.relations.personalities[1] = "balanced"
		state.governments[0]!.ethics = ["martial"]
		expect(FEDERATIONS.allowedTypes({ state, empire: 0 })).toContain("military")
		expect(form("military").accepted).toBe(true)
		const federation = FEDERATIONS.of({ state, empire: 0 })!
		expect(federation).toMatchObject({ type: "military", members: [0, 1], president: 0, experience: 0 })
		expect(FEDERATIONS.of({ state, empire: 1 })).toBe(federation)
		expect(RELATIONS.holds({ state, kind: "federation", from: 1, to: 0 })).toBe(true)
		expect(form("standard")).toEqual({ accepted: false, reason: "in-federation" })
		OPINION.month({ state })
		expect(OPINION.records({ state, holder: 0, target: 1 }).find((record) => record.modifier === "federation")?.value).toBe(50)
		expect(OFFERS.context({ state, empire: 1 }).hasFederation).toBe(true)
		expect(OFFERS.context({ state, empire: 2 }).hasFederation).toBe(false)
		OBSERVED.formation = { refuser: refuser.id, federation }
	})

	it("blocks subjects from joining and members from declaring war on each other, and calls members into each other's wars", () => {
		friends({ state, a: 0, b: 1 })
		RELATIONS.add({ state, kind: "subject", from: 2, to: 1 })
		expect(apply({ state, command: { kind: "form-federation", empire: 0, partner: 1, type: "standard" } })).toEqual({ accepted: false, reason: "is-subject" })
		RELATIONS.remove({ state, kind: "subject", from: 2, to: 1 })
		federate({ state, members: [0, 1, 2], type: "standard" })
		RELATIONS.remove({ state, kind: "defensive-pact", from: 0, to: 1 })
		expect(FEDERATIONS.canDeclareWar({ state, attacker: 0, defender: 1 })).toBe(false)
		expect(FEDERATIONS.canDeclareWar({ state, attacker: 2, defender: 0 })).toBe(false)
		expect(FEDERATIONS.canDeclareWar({ state, attacker: 0, defender: 3 })).toBe(true)
		RELATIONS.meet({ state, a: 0, b: 3 })
		expect(RELATIONS.callToArms({ state, attacker: 3, defender: 0 })).toEqual([1, 2])
		expect(RELATIONS.callToArms({ state, attacker: 3, defender: 2 })).toEqual([0, 1])
		expect(RELATIONS.callToArms({ state, attacker: 3, defender: 4 })).toEqual([])
	})

	it("moves cohesion monthly by +5, -0.25 a member, the default laws, ethics and envoys whatever the members' opinions, and clamps it at 100", () => {
		const federation = federate({ state, members: [0, 1], type: "standard" })
		const base = CONSTANTS.federationBaseCohesion + 2 * CONSTANTS.federationMembersPenalty + LAW_RULES.cohesionGrowth({ federation })
		expect(COHESION.growth({ state, federation })).toBeCloseTo(base, 10)
		const start = federation.cohesion
		monthly({ state })
		expect(federation.cohesion).toBeCloseTo(start + base, 10)
		state.relations.envoys.push({ empire: 0, target: 1, mode: "improve" }, { empire: 1, target: 0, mode: "improve" })
		expect(COHESION.growth({ state, federation })).toBeCloseTo(base + 2 * CONSTANTS.federationEnvoyBaseEffect, 10)
		state.relations.envoys.length = 0
		OPINION.setRecord({ state, holder: 0, target: 1, modifier: "insult", value: -500 })
		expect(COHESION.growth({ state, federation })).toBeCloseTo(base, 10)
		OPINION.setRecord({ state, holder: 0, target: 1, modifier: "insult", value: 0 })
		for (let i = 0; i < 60; i++) monthly({ state })
		expect(federation.cohesion).toBe(CONSTANTS.federationCohesionRange)
		OBSERVED.baseGrowth = base
	})

	it("penalizes more than three unique ethics and opposed ethics, and halves the penalty with the standard passive", () => {
		const federation = federate({ state, members: [0, 1, 2, 3], type: "standard" })
		const flat = CONSTANTS.federationBaseCohesion + 4 * CONSTANTS.federationMembersPenalty + LAW_RULES.cohesionGrowth({ federation })
		expect(COHESION.growth({ state, federation })).toBeCloseTo(flat, 10)
		state.governments[0]!.ethics = ["martial", "rational"]
		state.governments[1]!.ethics = ["peaceful", "devout"]
		state.governments[2]!.ethics = ["equality", "insular"]
		state.governments[3]!.ethics = ["open"]
		const unique = 7
		const opposed = 3
		const raw = CONSTANTS.federationEthicsPenalty * (unique - CONSTANTS.federationBaseEthics) + CONSTANTS.federationOpposingEthicsPenalty * opposed
		expect(FEDERATION_PERKS.federationValue({ federation, key: "ethics-penalty" })).toBe(-0.5)
		expect(COHESION.growth({ state, federation })).toBeCloseTo(flat + raw * 0.5, 10)
		OBSERVED.ethicsPenaltyHalved = raw * 0.5
	})

	it("loses 100 cohesion for each member after the first two, half that with the join perk, and 100 when a member leaves", () => {
		const federation = federate({ state, members: [0, 1], type: "standard" })
		federation.cohesion = 100
		expect(apply({ state, command: { kind: "invite-to-federation", empire: 0, partner: 2 } })).toEqual({ accepted: false, reason: "no-contact" })
		friends({ state, a: 0, b: 2 })
		friends({ state, a: 1, b: 2 })
		const invite = (empire: number, partner: number) => apply({ state, command: { kind: "invite-to-federation", empire, partner } })
		expect(invite(3, 4)).toEqual({ accepted: false, reason: "not-member" })
		expect(invite(0, 2).accepted).toBe(true)
		expect(federation.members).toEqual([0, 1, 2])
		expect(federation.cohesion).toBe(0)
		expect(invite(0, 2)).toEqual({ accepted: false, reason: "in-federation" })
		federation.experience = TABLE.types[0]!.levels[0]!.experience!
		federation.cohesion = 100
		expect(FEDERATION_PERKS.level({ federation })).toBe(2)
		friends({ state, a: 0, b: 3 })
		for (const other of [1, 2]) friends({ state, a: other, b: 3 })
		expect(invite(0, 3).accepted).toBe(true)
		expect(federation.cohesion).toBe(100 + CONSTANTS.federationJoinCohesionPenalty * 0.5)
		federation.cohesion = 100
		expect(apply({ state, command: { kind: "leave-federation", empire: 3 } }).accepted).toBe(true)
		expect(federation.cohesion).toBe(100 + CONSTANTS.federationLeaveCohesionPenalty)
		expect(RELATIONS.holds({ state, kind: "federation", from: 3, to: 0 })).toBe(false)
		expect(apply({ state, command: { kind: "leave-federation", empire: 3 } })).toEqual({ accepted: false, reason: "not-member" })
	})

	it("needs every member's vote to invite, and fails the invite when one member's score is negative", () => {
		const federation = federate({ state, members: [0, 1], type: "standard" })
		friends({ state, a: 0, b: 2 })
		friends({ state, a: 1, b: 2 })
		OPINION.setRecord({ state, holder: 1, target: 2, modifier: "insult", value: -1500 })
		state.relations.trust[RELATIONS.index({ state, holder: 1, target: 2 })] = 0
		expect(apply({ state, command: { kind: "invite-to-federation", empire: 0, partner: 2 } })).toEqual({ accepted: false, reason: "vote-failed" })
		OPINION.setRecord({ state, holder: 1, target: 2, modifier: "insult", value: 0 })
		expect(apply({ state, command: { kind: "invite-to-federation", empire: 0, partner: 2 } }).accepted).toBe(true)
		expect(federation.members).toEqual([0, 1, 2])
	})

	it("disbands when a member leaves a pair, records the broken federation against the leaver, and removes the relations", () => {
		federate({ state, members: [0, 1], type: "standard" })
		expect(apply({ state, command: { kind: "leave-federation", empire: 1 } }).accepted).toBe(true)
		expect(state.federations.list).toEqual([])
		expect(RELATIONS.holds({ state, kind: "federation", from: 0, to: 1 })).toBe(false)
		expect(OPINION.records({ state, holder: 0, target: 1 }).find((record) => record.modifier === "broke-federation")?.value).toBe(-200)
		expect(FEDERATIONS.of({ state, empire: 0 })).toBeUndefined()
		expect(FEDERATIONS.canDeclareWar({ state, attacker: 0, defender: 1 })).toBe(true)
	})

	it("kicks a member by majority vote only with three members", () => {
		const federation = federate({ state, members: [0, 1, 2], type: "standard" })
		const kick = (empire: number, partner: number) => apply({ state, command: { kind: "kick-from-federation", empire, partner } })
		expect(kick(0, 3)).toEqual({ accepted: false, reason: "not-member" })
		expect(kick(0, 0)).toEqual({ accepted: false, reason: "same-empire" })
		expect(kick(0, 2).accepted).toBe(false)
		OPINION.setRecord({ state, holder: 1, target: 2, modifier: "insult", value: -2000 })
		expect(kick(0, 2).accepted).toBe(true)
		expect(federation.members).toEqual([0, 1])
		expect(OPINION.records({ state, holder: 0, target: 2 }).some((record) => record.modifier === "broke-federation")).toBe(false)
		federation.members.push(3)
		expect(federation.members.length).toBe(3)
		RELATIONS.add({ state, kind: "federation", from: 3, to: 0 })
		RELATIONS.add({ state, kind: "federation", from: 3, to: 1 })
		OPINION.setRecord({ state, holder: 0, target: 3, modifier: "insult", value: -2000 })
		OPINION.setRecord({ state, holder: 1, target: 3, modifier: "insult", value: -2000 })
		expect(kick(1, 3).accepted).toBe(true)
		expect(federation.members).toEqual([0, 1])
		expect(kick(0, 1)).toEqual({ accepted: false, reason: "too-few-members" })
	})

	it("gains experience from positive cohesion, levels up at 1200 / 2400 / 4800 / 9600, loses it under negative cohesion and caps 2000 above the last level", () => {
		const federation = federate({ state, members: [0, 1], type: "standard" })
		federation.cohesion = 100
		const growth = COHESION.growth({ state, federation })
		expect(growth).toBeGreaterThan(0)
		monthly({ state })
		expect(federation.experience).toBeCloseTo(CONSTANTS.federationCohesionToXp * 100, 10)
		const levels: number[] = []
		for (const [experience, level] of [[1199, 1], [1200, 2], [2399, 2], [2400, 3], [4800, 4], [9600, 5]] as const) {
			federation.experience = experience
			levels.push(FEDERATION_PERKS.level({ federation }))
			expect(FEDERATION_PERKS.level({ federation })).toBe(level)
		}
		federation.experience = 9600
		federation.cohesion = 100
		for (let i = 0; i < 400; i++) monthly({ state })
		expect(federation.experience).toBe(9600 + CONSTANTS.federationExperienceBuffer)
		federation.experience = 1250
		federation.cohesion = -100
		expect(FEDERATION_PERKS.level({ federation })).toBe(2)
		for (let i = 0; i < 20; i++) monthly({ state })
		expect(federation.experience).toBeLessThan(1200)
		expect(federation.experience).toBeGreaterThan(0)
		expect(FEDERATION_PERKS.level({ federation })).toBe(1)
		federation.experience = 5
		federation.cohesion = -100
		monthly({ state })
		expect(federation.experience).toBe(0)
		OBSERVED.levels = levels
	})

	it("applies member perks by level and leader perks to the president only, and drops them on leaving", () => {
		for (const empire of [0, 1]) allowHegemony({ state, empire })
		const federation = federate({ state, members: [0, 1], type: "hegemony" })
		const [presidentEnvoys, memberEnvoys] = [0, 1].map((empire) => empireModifiers({ state, empire }).envoys ?? 0) as [number, number]
		const [presidentBefore, before, outsiderBefore] = [0, 1, 2].map((empire) => empireModifiers({ state, empire })["job-output:all"] ?? 0) as [number, number, number]
		expect(empireModifiers({ state, empire: 1 })["job-output:all"] ?? 0).toBe(before)
		federation.experience = 1199
		expect(empireModifiers({ state, empire: 1 })["job-output:all"] ?? 0).toBe(before)
		federation.experience = 2400
		expect(FEDERATION_PERKS.level({ federation })).toBe(3)
		const member = empireModifiers({ state, empire: 1 })
		const president = empireModifiers({ state, empire: 0 })
		expect((member["job-output:all"] ?? 0) - before).toBeCloseTo(0.05 * 2, 10)
		expect(president["job-output:all"] ?? 0).toBe(presidentBefore)
		expect(member.envoys ?? 0).toBe(memberEnvoys)
		expect(president.envoys).toBe(presidentEnvoys + 1)
		federation.experience = 9600
		expect((empireModifiers({ state, empire: 1 })["job-output:all"] ?? 0) - before).toBeCloseTo(0.05 * 3, 10)
		expect(empireModifiers({ state, empire: 2 })["job-output:all"] ?? 0).toBe(outsiderBefore)
		apply({ state, command: { kind: "leave-federation", empire: 1 } })
		expect(empireModifiers({ state, empire: 1 })["job-output:all"] ?? 0).toBe(before)
		OBSERVED.perksAtLevel5 = FEDERATION_PERKS.active({ federation: { ...federation, experience: 9600 } }).map((perk) => perk.id)
	})

	it("rotates the presidency every 20 years to the heaviest member who has not served, then starts a new cycle", () => {
		const federation = federate({ state, members: [0, 1, 2], type: "standard" })
		FEDERATIONS.setPowerRule({ rule: ({ empire }) => empire })
		expect(federation.president).toBe(0)
		state.day += 20 * YEAR_DAYS - MONTH_DAYS
		monthly({ state })
		expect(federation.president).toBe(0)
		state.day += MONTH_DAYS
		monthly({ state })
		expect(federation.president).toBe(2)
		expect(federation.presidentSince).toBe(state.day)
		state.day += 20 * YEAR_DAYS
		monthly({ state })
		expect(federation.president).toBe(1)
		state.day += 20 * YEAR_DAYS
		monthly({ state })
		expect(federation.president).toBe(2)
		apply({ state, command: { kind: "leave-federation", empire: 2 } })
		expect(federation.members).toEqual([0, 1])
		expect(federation.president).toBe(1)
		expect(federation.presidentSince).toBe(state.day)
		OBSERVED.presidencyOrder = [0, 2, 1, 2]
	})

	it("lets the stand-in AI form a federation from a defensive pact and leave when a member's score falls below the break threshold", () => {
		friends({ state, a: 0, b: 1 })
		AI_FEDERATIONS.step({ state })
		expect(state.federations.list).toEqual([])
		state.relations.personalities[0] = "federation-builders"
		state.relations.personalities[1] = "federation-builders"
		AI_FEDERATIONS.step({ state })
		expect(state.federations.list).toEqual([])
		state.day += 5 * YEAR_DAYS
		AI_FEDERATIONS.step({ state })
		const federation = FEDERATIONS.of({ state, empire: 0 })!
		expect(federation.members).toEqual([0, 1])
		expect(federation.type).toBe("standard")
		RELATIONS.remove({ state, kind: "federation", from: 0, to: 1 })
		state.federations.list = []
		state.relations.personalities[0] = "evangelising-zealots"
		state.relations.personalities[1] = "spiritual-seekers"
		state.governments[0]!.ethics = ["devout"]
		AI_FEDERATIONS.step({ state })
		expect(FEDERATIONS.of({ state, empire: 0 })!.type).toBe("spiritualist")
		OPINION.setRecord({ state, holder: 1, target: 0, modifier: "insult", value: -1500 })
		state.relations.trust[RELATIONS.index({ state, holder: 1, target: 0 })] = 0
		RELATIONS.remove({ state, kind: "defensive-pact", from: 0, to: 1 })
		AI_FEDERATIONS.step({ state })
		expect(FEDERATIONS.of({ state, empire: 1 })).toBeUndefined()
	})

	it("survives a save and restore with the same federations and hash", () => {
		const federation = federate({ state, members: [0, 1, 2], type: "standard" })
		federation.experience = 777
		federation.cohesion = -12.5
		const copy = restore(state)
		expect(copy.federations).toEqual(state.federations)
		expect(STATE.hash(copy)).toBe(STATE.hash(state))
	})
})
