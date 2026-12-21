import { afterEach, beforeEach, describe, expect, it } from "vitest"
import { AI_COMMUNITY } from "@/model/starreach/ai/community"
import { COMMANDS } from "@/model/starreach/commands"
import type { Command } from "@/model/starreach/commands/types"
import { COMMUNITY } from "@/model/starreach/diplomacy/community"
import { BALLOT } from "@/model/starreach/diplomacy/community/ballot"
import { MEMBERSHIP } from "@/model/starreach/diplomacy/community/membership"
import { OFFICES } from "@/model/starreach/diplomacy/community/offices"
import { QUEUE } from "@/model/starreach/diplomacy/community/queue"
import { RESOLUTIONS } from "@/model/starreach/diplomacy/community/resolutions"
import { SESSION } from "@/model/starreach/diplomacy/community/session"
import { RELATIONS } from "@/model/starreach/diplomacy/relations"
import { OPINION } from "@/model/starreach/diplomacy/relations/opinion"
import type { GameState } from "@/model/starreach/state/types"
import { TABLES } from "@/model/starreach/tables"
import { REGISTRY } from "@/model/starreach/tick/registry"
import { quietGame } from "@/test/starreach/fleets-fixture"

const CONSTANTS = TABLES.community().constants[0]
const GROUP = [0, 1, 2, 3]
const RICH = 100000
const MONTH = 30

function apply({ state, command }: { state: GameState; command: Command }): ReturnType<typeof COMMANDS.apply> {
	return COMMANDS.apply({ state, command })
}

function monthly({ state }: { state: GameState }): void {
	for (const step of COMMUNITY.registration.monthlySteps) step({ state })
}

function convene({ state }: { state: GameState }): void {
	for (const government of state.governments) {
		government.civics = government.civics.filter((civic) => !RELATIONS.GENOCIDAL_CIVICS.includes(civic))
		government.ethics = ["open"]
	}
	state.relations.personalities.fill("balanced")
	for (const stock of state.stockpiles) stock.resources.influence = RICH
	for (const a of GROUP) for (const b of GROUP) if (a < b) RELATIONS.meet({ state, a, b })
	MEMBERSHIP.found({ state, group: GROUP })
	state.community.councilSize = 3
	SESSION.refreshCouncil({ state })
}

function queued({ state, empire }: { state: GameState; empire: number }): string {
	const option = RESOLUTIONS.proposable({ state, empire }).find((candidate) => !QUEUE.find({ state, id: candidate.id }) && state.community.floor?.id !== candidate.id)!
	expect(apply({ state, command: { kind: "propose-resolution", empire, resolution: option.id, target: option.target } })).toEqual({ accepted: true })
	return option.id
}

describe("senate session", () => {
	let state: GameState

	beforeEach(() => {
		state = quietGame({ seed: "senate-1", sources: [] })
		convene({ state })
	})

	afterEach(() => {
		REGISTRY.install({ domains: [] })
	})

	it("runs the source's cycle: recess 720 days, a floor of 1440 days, the result 2160 days after the last one", () => {
		const formed = state.day
		state.community.councilSize = 0
		SESSION.refreshCouncil({ state })
		queued({ state, empire: 0 })
		const opened: number[] = []
		const ended: number[] = []
		for (let step = 0; step < 150; step++) {
			state.day += MONTH
			const before = state.community.history.length
			const floor = state.community.floor
			monthly({ state })
			if (state.community.floor !== null && floor === null) opened.push(state.day)
			if (state.community.history.length > before) ended.push(state.day)
			AI_COMMUNITY.step({ state })
		}
		expect(opened[0]).toBeGreaterThanOrEqual(formed + CONSTANTS.senateRecessTimer)
		expect(opened[0]! % MONTH).toBe(0)
		expect(ended[0]).toBe(opened[0]! + CONSTANTS.resolutionVoteTimer)
		expect(ended.length).toBeGreaterThanOrEqual(2)
		for (let index = 1; index < ended.length; index++) {
			expect(opened[index]! - ended[index - 1]!).toBeGreaterThanOrEqual(CONSTANTS.senateRecessTimer)
			expect(ended[index]! - opened[index]!).toBe(CONSTANTS.resolutionVoteTimer)
		}
		expect(state.community.sessions).toBe(opened.length)
	})

	it("sends the proposal with the most supporting diplomatic weight to the floor and skips a frozen one", () => {
		const first = queued({ state, empire: 0 })
		const second = queued({ state, empire: 1 })
		const [one, two] = [QUEUE.find({ state, id: first })!, QUEUE.find({ state, id: second })!]
		for (const empire of GROUP) {
			one.votes = one.votes.filter((vote) => vote.empire !== empire || empire === 0)
			two.votes = two.votes.filter((vote) => vote.empire !== empire || empire === 1)
		}
		one.votes.push({ empire: 2, stance: "oppose", day: 0, favors: [] })
		two.votes.push({ empire: 2, stance: "support", day: 0, favors: [] })
		const weight = (empire: number) => BALLOT.power({ state, empire })
		const expected = weight(1) + weight(2) > weight(0) ? [second, first] : [first, second]
		expect(QUEUE.ranked({ state }).map((entry) => entry.id)).toEqual(expected)
		QUEUE.freeze({ state, id: expected[0]! })
		expect(QUEUE.ranked({ state }).map((entry) => entry.id)).toEqual([expected[1]])
		state.day += CONSTANTS.communityFreezeResolutionMonths * MONTH
		expect(QUEUE.ranked({ state })[0]!.id).toBe(expected[0])
	})

	it("gives every other member a support or oppose stance when queued, never an abstention, and holds a changed vote for 120 days", () => {
		const id = queued({ state, empire: 0 })
		const entry = QUEUE.find({ state, id })!
		expect(entry.votes.map((vote) => vote.empire).sort()).toEqual(GROUP)
		expect(entry.votes.every((vote) => vote.stance !== "abstain")).toBe(true)
		expect(entry.votes.find((vote) => vote.empire === 0)).toMatchObject({ stance: "support" })
		const vote = (stance: "support" | "oppose" | "abstain") => apply({ state, command: { kind: "vote-resolution", empire: 1, resolution: id, stance } })
		const held = entry.votes.find((cast) => cast.empire === 1)!.stance
		const other = held === "abstain" ? "support" : "abstain"
		expect(vote(held).accepted).toBe(true)
		expect(vote(other)).toEqual({ accepted: false, reason: "cannot-change-vote" })
		state.day += CONSTANTS.changeVoteCooldown
		expect(vote(other).accepted).toBe(true)
		expect(entry.votes.find((cast) => cast.empire === 1)).toMatchObject({ stance: other, day: state.day })
		expect(apply({ state, command: { kind: "vote-resolution", empire: 0, resolution: id, stance: "oppose" } })).toEqual({ accepted: false, reason: "own-resolution" })
		expect(apply({ state, command: { kind: "vote-resolution", empire: 1, resolution: "nonsense", stance: "oppose" } })).toEqual({ accepted: false, reason: "not-queued" })
	})

	it("lets a councilor declare another member's queued resolution an emergency measure during recess, once per 7200 days", () => {
		const id = queued({ state, empire: 0 })
		const emergency = (empire: number, resolution: string) => apply({ state, command: { kind: "emergency-measure", empire, resolution } })
		expect(emergency(0, id)).toEqual({ accepted: false, reason: "own-resolution" })
		state.community.council = state.community.council.filter((empire) => empire !== 3)
		expect(emergency(3, id)).toEqual({ accepted: false, reason: "not-councilor" })
		const seated = state.community.council.find((empire) => empire !== 0)!
		const before = OPINION.of({ state, holder: 0, target: seated })
		expect(emergency(seated, id).accepted).toBe(true)
		expect(state.community.floor).toMatchObject({ id, day: state.day, endDay: state.day + CONSTANTS.resolutionVoteTimer })
		expect(OPINION.of({ state, holder: 0, target: seated })).toBeGreaterThan(before)
		expect(OPINION.valueOf({ state, holder: 0, target: seated, modifier: "emergency-measure" })).toBe(100)
		const next = queued({ state, empire: 3 })
		expect(emergency(seated, next)).toEqual({ accepted: false, reason: "session-in-progress" })
		state.day = state.community.floor!.endDay
		monthly({ state })
		expect(emergency(seated, next)).toEqual({ accepted: false, reason: "emergency-cooldown" })
		state.day += CONSTANTS.emergencyMeasuresCooldown
		expect(emergency(seated, next).accepted).toBe(true)
	})

	it("lets the custodian freeze a proposal for 48 months at 200 influence and end a session after 720 days at 190", () => {
		const id = queued({ state, empire: 0 })
		const freeze = (empire: number) => apply({ state, command: { kind: "freeze-resolution", empire, resolution: id } })
		const end = (empire: number) => apply({ state, command: { kind: "end-session", empire } })
		expect(freeze(1)).toEqual({ accepted: false, reason: "no-custodian" })
		OFFICES.appoint({ state, empire: 1 })
		const before = state.stockpiles[1]!.resources.influence
		expect(freeze(1).accepted).toBe(true)
		expect(before - state.stockpiles[1]!.resources.influence).toBe(CONSTANTS.freezeResolutionCost)
		expect(freeze(1)).toEqual({ accepted: false, reason: "frozen" })
		expect(SESSION.open({ state })).toBe(false)
		state.day += CONSTANTS.communityFreezeResolutionMonths * MONTH
		expect(SESSION.open({ state })).toBe(true)
		expect(end(1)).toEqual({ accepted: false, reason: "too-early" })
		state.day += CONSTANTS.resolutionVotePrematureTimer
		expect(end(2)).toEqual({ accepted: false, reason: "no-custodian" })
		const funds = state.stockpiles[1]!.resources.influence
		expect(end(1).accepted).toBe(true)
		expect(funds - state.stockpiles[1]!.resources.influence).toBe(CONSTANTS.endSenateSessionCost)
		expect(state.community.floor).toBeNull()
		expect(state.community.history.at(-1)).toMatchObject({ id })
		expect(state.community.nextSessionDay).toBe(state.day + CONSTANTS.senateRecessTimer)
	})

	it("drops a queued proposal whose resolution is no longer available when the recess ends", () => {
		const id = queued({ state, empire: 0 })
		state.community.active.push({ id, proposer: 0, day: 0, target: -1 })
		expect(RESOLUTIONS.row({ id })!.repeal || !RESOLUTIONS.available({ state, empire: 0, id })).toBe(true)
		if (!RESOLUTIONS.row({ id })!.repeal) {
			expect(SESSION.open({ state })).toBe(false)
			expect(state.community.queue).toEqual([])
		}
	})
})
