import { mkdirSync, writeFileSync } from "node:fs"
import { afterAll, afterEach, beforeEach, describe, expect, it } from "vitest"
import { AI_COMMUNITY } from "@/model/starreach/ai/community"
import { COMMANDS } from "@/model/starreach/commands"
import type { Command } from "@/model/starreach/commands/types"
import { CONDITIONS } from "@/model/starreach/conditions"
import { COLONY } from "@/model/starreach/colonies"
import { COMMUNITY } from "@/model/starreach/diplomacy/community"
import { MEMBERSHIP } from "@/model/starreach/diplomacy/community/membership"
import { QUEUE } from "@/model/starreach/diplomacy/community/queue"
import { RESOLUTIONS } from "@/model/starreach/diplomacy/community/resolutions"
import { SESSION } from "@/model/starreach/diplomacy/community/session"
import { DIPLOMATIC_WEIGHT } from "@/model/starreach/diplomacy/community/weight"
import { FEDERATIONS } from "@/model/starreach/diplomacy/federations"
import { RELATIONS } from "@/model/starreach/diplomacy/relations"
import { OPINION } from "@/model/starreach/diplomacy/relations/opinion"
import { MARKET } from "@/model/starreach/market"
import { MODIFIERS } from "@/model/starreach/modifiers"
import { COST } from "@/model/starreach/research/cost"
import { OFFERS } from "@/model/starreach/research/offers"
import { TREE } from "@/model/starreach/research/tree"
import { STATE } from "@/model/starreach/state"
import type { GameState } from "@/model/starreach/state/types"
import { TABLES } from "@/model/starreach/tables"
import { REGISTRY } from "@/model/starreach/tick/registry"
import { quietGame, restore } from "@/test/starreach/fleets-fixture"

const SEED = "community-1"
const TABLE = TABLES.community()
const CONSTANTS = TABLE.constants[0]
const OBSERVED: Record<string, unknown> = {}
const YEAR_DAYS = 360
const RICH = 100000

function apply({ state, command }: { state: GameState; command: Command }): ReturnType<typeof COMMANDS.apply> {
	return COMMANDS.apply({ state, command })
}

function monthly({ state }: { state: GameState }): void {
	for (const step of COMMUNITY.registration.monthlySteps) step({ state })
}

function calm({ state }: { state: GameState }): void {
	for (const government of state.governments) {
		government.civics = government.civics.filter((civic) => !TABLES.community().formation.homicidalCivics.includes(civic))
		government.ethics = ["open"]
	}
	state.relations.personalities.fill("balanced")
	state.relations.strength.fill(0)
	for (const stock of state.stockpiles) stock.resources.influence = RICH
}

function acquaint({ state, group }: { state: GameState; group: number[] }): void {
	for (const a of group) for (const b of group) if (a < b) RELATIONS.meet({ state, a, b })
}

function convene({ state, group }: { state: GameState; group: number[] }): void {
	acquaint({ state, group })
	MEMBERSHIP.found({ state, group })
	SESSION.refreshCouncil({ state })
}

function setNet({ state, empire, energy }: { state: GameState; empire: number; energy: number }): void {
	state.stockpiles[empire]!.net.energy = energy
}

function sessionWith({ state, group }: { state: GameState; group: number[] }): void {
	convene({ state, group })
}

function decide({ state }: { state: GameState }): void {
	expect(SESSION.open({ state })).toBe(true)
	state.day = state.community.floor!.endDay
	monthly({ state })
}

function proposal({ state, proposer, id }: { state: GameState; proposer: number; id: string }): ReturnType<typeof COMMANDS.apply> {
	return apply({ state, command: { kind: "propose-resolution", empire: proposer, resolution: id, target: -1 } })
}

function unanimousRow({ state, group }: { state: GameState; group: number[] }): string {
	const ranked = RESOLUTIONS.all()
		.filter(
			(row) =>
				!row.repeal &&
				row.modifiers.length > 0 &&
				group.every((empire) => RESOLUTIONS.available({ state, empire, id: row.id }) && RESOLUTIONS.weightOf({ state, empire, id: row.id, target: -1 }) >= CONSTANTS.resolutionVoteSupportThreshold),
		)
		.map((row) => ({ id: row.id, top: Math.max(...group.map((empire) => RESOLUTIONS.weightOf({ state, empire, id: row.id, target: -1 }))) }))
		.sort((a, b) => a.top - b.top)
	if (ranked.length === 0) throw new Error("no resolution every member supports")
	return ranked[0]!.id
}

function flaggedRow(): { id: string; ethic: string } {
	for (const row of RESOLUTIONS.all()) {
		const pro = RESOLUTIONS.reactions({ id: row.id }).find((flag) => flag.startsWith("pro-"))
		if (pro === undefined || row.repeal) continue
		const ethic = TABLES.factions().factions.find((faction) => faction.id === pro.slice("pro-".length))!.ethic
		const context = CONDITIONS.empire({ ethics: [ethic] })
		if (CONDITIONS.weight({ weight: row.weight, context }) >= CONSTANTS.resolutionVoteSupportThreshold) return { id: row.id, ethic }
	}
	throw new Error("no resolution a faction cheers")
}

describe("galactic community", () => {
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
		writeFileSync("stats/starreach/community-unit.json", JSON.stringify(OBSERVED, null, 2))
	})

	it("loads the resolutions and the plan's constants with their sources", () => {
		expect(TABLE.resolutions.length).toBeGreaterThan(60)
		expect(TABLE.resolutions.some((row) => row.id === "galactic-market-form")).toBe(true)
		const known = new Set(TABLE.resolutions.map((row) => row.id))
		const repeals = TABLE.resolutions.filter((row) => row.repeal)
		expect(repeals.length).toBeGreaterThan(30)
		for (const row of repeals) expect(row.cancels.length).toBeGreaterThan(0)
		expect(repeals.flatMap((row) => row.cancels).filter((id) => known.has(id)).length).toBeGreaterThan(30)
		expect(CONSTANTS).toMatchObject({
			formationMetEmpires: 3,
			resolutionVoteTimer: 1440,
			senateRecessTimer: 720,
			resolutionVotePrematureTimer: 720,
			changeVoteCooldown: 120,
			emergencyMeasuresCooldown: 7200,
			communityFreezeResolutionMonths: 48,
			resolutionVoteEmergencyThreshold: 10,
			resolutionVoteFreezeThresholdDelta: 3,
			freezeResolutionCost: 200,
			endSenateSessionCost: 190,
			techPowerCostDiv: 100,
			techBasePower: 200,
			diplomacyWeightEconomyFactor: 0.15,
			diplomacyWeightTechnologyFactor: 0.1,
			diplomacyWeightNavalFactor: 0.025,
			diplomacyWeightPopBase: 0.01,
			diplomacyWeightPopHappiness: 2,
			joinCommunityInfluenceCost: 100,
			leaveCommunityMinInfluenceCost: 100,
			leaveCommunityMaxInfluenceCost: 500,
			leaveCommunityInfluenceCostFactor: 0.5,
			resolutionProposerOpinionMinFactor: 0.5,
			resolutionProposerOpinionMaxFactor: 1.3,
			councilDiplomacyWeightModifier: 1.5,
			passedWeight: 0.05,
			failedWeight: -0.05,
			weightModifierDays: 2200,
			flagDays: 360,
		})
		OBSERVED.resolutions = TABLE.resolutions.length
		OBSERVED.constants = CONSTANTS
	})

	it("forms through the galcom.1 vote: yearly call, a vote 360 days later, three ayes found it, fewer wait 18000 days", () => {
		const { formation } = state.community
		const everyone = Array.from(state.galaxy.homes.keys())
		for (const a of everyone) for (const b of everyone) if (a < b) RELATIONS.meet({ state, a, b })
		state.day = 359
		monthly({ state })
		expect(formation.begun).toBe(false)
		state.day = 360
		monthly({ state })
		expect(formation.begun).toBe(true)
		expect(formation.voteDay).toBe(360 + CONSTANTS.formationVoteDays)
		expect(formation.ayes.length + formation.nays.length).toBeGreaterThanOrEqual(CONSTANTS.formationMinPlayable)
		formation.ayes = [0, 1, 2]
		formation.nays = [3]
		state.day = formation.voteDay
		monthly({ state })
		expect(state.community).toMatchObject({ formed: true, members: [0, 1, 2], nextSessionDay: state.day + CONSTANTS.senateRecessTimer })
		state.community.councilSize = 3
		SESSION.refreshCouncil({ state })
		expect([...state.community.council].sort()).toEqual([0, 1, 2])
		expect(OFFERS.context({ state, empire: 1 })).toMatchObject({ communityFormed: true, inCommunity: true })
		expect(OFFERS.context({ state, empire: 3 })).toMatchObject({ communityFormed: true, inCommunity: false })
	})

	it("fails a vote with fewer than three ayes and retries after 18000 days at 0.5 communications", () => {
		const { formation } = state.community
		const everyone = Array.from(state.galaxy.homes.keys())
		for (const a of everyone) for (const b of everyone) if (a < b) RELATIONS.meet({ state, a, b })
		state.day = 360
		monthly({ state })
		formation.ayes = [0, 1]
		state.day = formation.voteDay
		monthly({ state })
		expect(state.community.formed).toBe(false)
		expect(formation).toMatchObject({ failed: true, retryDay: state.day + CONSTANTS.formationRetryDays })
		state.day = formation.retryDay
		monthly({ state })
		expect(formation.voteDay).toBe(state.day + CONSTANTS.formationVoteDays)
	})

	it("keeps out empires with a homicidal civic and invites the rest after the formation, each answering by its ai_chance", () => {
		state.governments[2]!.civics = ["fanatic-purifiers"]
		expect(MEMBERSHIP.willing({ state, empire: 2 })).toBe(false)
		expect(MEMBERSHIP.willing({ state, empire: 4 })).toBe(true)
		convene({ state, group: [0, 1, 3] })
		RELATIONS.meet({ state, a: 0, b: 2 })
		RELATIONS.meet({ state, a: 0, b: 4 })
		state.governments[4]!.ethics = ["fanatic-open"]
		state.community.formation.inviteDay = 0
		state.day = 1
		monthly({ state })
		expect(state.community.members).not.toContain(2)
		expect(state.community.formation.nays).toContain(2)
		expect(state.community.formation.inviteDay).toBe(1 + CONSTANTS.inviteRepeatDays)
		expect(state.community.formation.ayes.length + state.community.formation.nays.length + state.community.members.length).toBeGreaterThan(0)
	})

	it("charges 100 influence to join after the formation and rejects the unformed, the unwilling, the unmet, the poor and the member", () => {
		const join = (empire: number) => apply({ state, command: { kind: "join-community", empire } })
		expect(join(3)).toEqual({ accepted: false, reason: "not-formed" })
		convene({ state, group: [0, 1, 2] })
		expect(join(0)).toEqual({ accepted: false, reason: "already-member" })
		expect(join(3)).toEqual({ accepted: false, reason: "no-contact" })
		RELATIONS.meet({ state, a: 3, b: 0 })
		state.stockpiles[3]!.resources.influence = CONSTANTS.joinCommunityInfluenceCost - 1
		expect(join(3)).toEqual({ accepted: false, reason: "unaffordable" })
		state.stockpiles[3]!.resources.influence = 250
		state.governments[3]!.civics = ["fanatic-purifiers"]
		expect(join(3)).toEqual({ accepted: false, reason: "unwilling" })
		state.governments[3]!.civics = []
		RELATIONS.add({ state, kind: "subject", from: 0, to: 3 })
		expect(join(3)).toEqual({ accepted: false, reason: "is-subject" })
		RELATIONS.remove({ state, kind: "subject", from: 0, to: 3 })
		expect(join(3).accepted).toBe(true)
		expect(state.stockpiles[3]!.resources.influence).toBe(150)
		expect(state.community.members).toEqual([0, 1, 2, 3])
		monthly({ state })
		expect(OPINION.valueOf({ state, holder: 3, target: 0, modifier: "fellow-galcom-member" })).toBe(50)
		expect(OPINION.valueOf({ state, holder: 4, target: 0, modifier: "fellow-galcom-member" })).toBe(0)
	})

	it("charges 0.5 times the empire size between 100 and 500 influence to leave, blocks rejoining and sours the members", () => {
		convene({ state, group: [0, 1, 2] })
		RELATIONS.meet({ state, a: 0, b: 3 })
		const small = MEMBERSHIP.leaveCost({ state, empire: 1 })
		expect(small).toBe(Math.min(500, Math.max(100, 0.5 * COST.empireSize({ state, empire: 1 }))))
		expect(small).toBeGreaterThanOrEqual(100)
		state.galaxy.systemOwner.fill(0)
		expect(0.5 * COST.empireSize({ state, empire: 0 })).toBeGreaterThan(500)
		expect(MEMBERSHIP.leaveCost({ state, empire: 0 })).toBe(500)
		const before = state.stockpiles[1]!.resources.influence
		expect(apply({ state, command: { kind: "leave-community", empire: 3 } })).toEqual({ accepted: false, reason: "not-member" })
		expect(apply({ state, command: { kind: "leave-community", empire: 1 } }).accepted).toBe(true)
		expect(before - state.stockpiles[1]!.resources.influence).toBe(small)
		expect(state.community.members).toEqual([0, 2])
		expect(OPINION.valueOf({ state, holder: 0, target: 1, modifier: "left-community" })).toBe(-75)
		expect(apply({ state, command: { kind: "join-community", empire: 1 } })).toEqual({ accepted: false, reason: "left-recently" })
		state.day += CONSTANTS.leftCommunityModifierTimer
		monthly({ state })
		expect(OPINION.valueOf({ state, holder: 0, target: 1, modifier: "left-community" })).toBe(0)
		expect(apply({ state, command: { kind: "join-community", empire: 1 } }).accepted).toBe(true)
		OBSERVED.leaveCost = { small, large: MEMBERSHIP.leaveCost({ state, empire: 0 }) }
	})

	it("weighs economy, tech, fleet power and pops by the defines, then scales by the diplomatic weight modifier", () => {
		const empire = 0
		const stock = state.stockpiles[empire]!
		for (const resource of Object.keys(stock.net) as (keyof typeof stock.net)[]) {
			stock.net[resource] = 0
			stock.spent[resource] = 0
		}
		stock.net.energy = 40
		stock.spent.energy = 60
		stock.net.minerals = 50
		stock.net.alloys = 8
		stock.net.unity = 10
		stock.net.food = -400
		state.techs[empire] = TREE.techs.slice(0, 3).map((tech) => tech.id)
		state.relations.strength[empire] = 1000000
		const pops = state.colonies.filter((colony) => colony.empire === empire).reduce((sum, colony) => sum + (COLONY.totalPops({ groups: colony.groups }) / 100) * (0.01 + 2 * colony.stability.happiness), 0)
		const economy = (100 + 50 + 8 * 4) * 0.15
		const tech = (200 + TREE.techs.slice(0, 3).reduce((sum, row) => sum + row.cost, 0) / 100) * 0.1
		const fleet = 1000000 * 0.025
		const scale = 1 + (MODIFIERS.of({ state, scope: { kind: "empire", empire } })["diplomatic-weight"] ?? 0)
		const parts = DIPLOMATIC_WEIGHT.breakdown({ state, empire })
		expect(parts.economy).toBeCloseTo(economy, 8)
		expect(parts.tech).toBeCloseTo(tech, 8)
		expect(parts.pops).toBeCloseTo(pops, 8)
		expect(parts.fleet).toBeCloseTo(fleet, 8)
		expect(DIPLOMATIC_WEIGHT.of({ state, empire })).toBeCloseTo((economy + tech + fleet + pops) * scale, 8)
		OBSERVED.weightSample = parts
	})

	it("passes a resolution when the weight behind it exceeds the weight against it, not the head count", () => {
		const group = [0, 1, 2]
		sessionWith({ state, group })
		const id = unanimousRow({ state, group })
		OPINION.setRecord({ state, holder: 1, target: 0, modifier: "insult", value: -1500 })
		for (const empire of group) setNet({ state, empire, energy: 100 })
		setNet({ state, empire: 1, energy: 5000 })
		expect(proposal({ state, proposer: 0, id }).accepted).toBe(true)
		expect(SESSION.open({ state })).toBe(true)
		expect(state.community.floor).toMatchObject({ id, proposer: 0 })
		state.day = state.community.floor!.endDay
		monthly({ state })
		expect(state.community.floor).toBeNull()
		expect(state.community.history.at(-1)).toMatchObject({ id, proposer: 0, outcome: "failed" })
		expect(RESOLUTIONS.isActive({ state, id })).toBe(false)
		expect(OPINION.valueOf({ state, holder: 1, target: 0, modifier: "opposed-resolution" })).toBe(-25)
		expect(OPINION.valueOf({ state, holder: 2, target: 0, modifier: "supported-resolution" })).toBe(25)
		const failed = state.community.history.at(-1)!
		expect(failed.oppose).toBeGreaterThan(failed.support)
		state.community.categoryUses = []
		setNet({ state, empire: 1, energy: 0 })
		expect(proposal({ state, proposer: 0, id }).accepted).toBe(true)
		decide({ state })
		const passed = state.community.history.at(-1)!
		expect(passed.outcome).toBe("passed")
		expect(passed.support).toBeGreaterThan(passed.oppose)
		expect(RESOLUTIONS.isActive({ state, id })).toBe(true)
		OBSERVED.votes = { failed, passed }
	})

	it("pays the cost, allows one pending proposal per member, a resolution once, one per category cooldown after a pass, and queues while the floor is taken", () => {
		const group = [0, 1, 2]
		sessionWith({ state, group })
		const id = unanimousRow({ state, group })
		const row = RESOLUTIONS.row({ id })!
		expect(proposal({ state, proposer: 3, id })).toEqual({ accepted: false, reason: "not-member" })
		expect(proposal({ state, proposer: 0, id: "nonsense" })).toEqual({ accepted: false, reason: "unknown-resolution" })
		state.stockpiles[0]!.resources.influence = row.cost - 1
		expect(proposal({ state, proposer: 0, id })).toEqual({ accepted: false, reason: "unaffordable" })
		state.stockpiles[0]!.resources.influence = RICH
		expect(proposal({ state, proposer: 0, id }).accepted).toBe(true)
		expect(state.stockpiles[0]!.resources.influence).toBe(RICH - row.cost)
		expect(proposal({ state, proposer: 0, id })).toEqual({ accepted: false, reason: "already-pending" })
		expect(proposal({ state, proposer: 1, id })).toEqual({ accepted: false, reason: "already-proposed" })
		SESSION.open({ state })
		expect(state.community.floor).toMatchObject({ id })
		expect(proposal({ state, proposer: 1, id })).toEqual({ accepted: false, reason: "already-proposed" })
		const other = RESOLUTIONS.proposable({ state, empire: 0 }).find((option) => option.id !== id && option.target === -1)!
		expect(proposal({ state, proposer: 0, id: other.id }).accepted).toBe(true)
		expect(apply({ state, command: { kind: "withdraw-resolution", empire: 0 } }).accepted).toBe(true)
		expect(state.community.queue).toEqual([])
		expect(apply({ state, command: { kind: "withdraw-resolution", empire: 0 } })).toEqual({ accepted: false, reason: "not-proposer" })
		state.day = state.community.floor!.endDay
		monthly({ state })
		expect(state.community.history.at(-1)).toMatchObject({ id, outcome: "passed" })
		expect(state.community.categoryUses).toEqual([{ category: row.category, day: state.day }])
		const sibling = RESOLUTIONS.all().find((other) => other.id !== id && other.category === row.category && !other.repeal && RESOLUTIONS.available({ state, empire: 1, id: other.id }))
		if (sibling !== undefined) expect(proposal({ state, proposer: 1, id: sibling.id })).toEqual({ accepted: false, reason: "category-cooldown" })
		state.day += CONSTANTS.categoryVoteCooldown
		expect(RESOLUTIONS.categoryReady({ state, category: row.category })).toBe(true)
		expect(proposal({ state, proposer: 1, id }).accepted).toBe(!RESOLUTIONS.isActive({ state, id }))
	})

	it("lets a councilor veto the floor at three times the cost, failing it at once and souring supporters, and waits out the cooldown", () => {
		const group = [0, 1, 2, 3]
		sessionWith({ state, group })
		for (const empire of group) setNet({ state, empire, energy: empire === 3 ? 0 : 1000 })
		state.community.councilSize = 3
		state.community.councilVeto = true
		SESSION.refreshCouncil({ state })
		expect([...state.community.council].sort()).toEqual([0, 1, 2])
		const id = unanimousRow({ state, group })
		const veto = (empire: number) => apply({ state, command: { kind: "veto-resolution", empire } })
		expect(veto(1)).toEqual({ accepted: false, reason: "no-floor" })
		expect(proposal({ state, proposer: 0, id }).accepted).toBe(true)
		SESSION.open({ state })
		expect(veto(3)).toEqual({ accepted: false, reason: "not-councilor" })
		expect(veto(0)).toEqual({ accepted: false, reason: "own-proposal" })
		const before = state.stockpiles[1]!.resources.influence
		expect(veto(1).accepted).toBe(true)
		expect(before - state.stockpiles[1]!.resources.influence).toBe(3 * RESOLUTIONS.row({ id })!.cost)
		expect(state.community.floor).toBeNull()
		expect(state.community.nextSessionDay).toBe(state.day + CONSTANTS.senateRecessTimer)
		expect(veto(1)).toEqual({ accepted: false, reason: "no-floor" })
		expect(state.community.history.at(-1)).toMatchObject({ id, outcome: "vetoed", vetoer: 1 })
		expect(RESOLUTIONS.isActive({ state, id })).toBe(false)
		expect(OPINION.valueOf({ state, holder: 2, target: 1, modifier: "vetoed-resolution" })).toBe(-75)
		expect(OPINION.valueOf({ state, holder: 0, target: 1, modifier: "vetoed-resolution" })).toBe(-75)
		state.community.categoryUses = []
		expect(proposal({ state, proposer: 0, id }).accepted).toBe(true)
		SESSION.open({ state })
		expect(veto(1)).toEqual({ accepted: false, reason: "veto-cooldown" })
		state.day += CONSTANTS.vetoCooldown
		expect(veto(1).accepted).toBe(true)
	})

	it("counts a councilor's vote at 1.5 times its diplomatic weight", () => {
		const group = [0, 1, 2, 3]
		sessionWith({ state, group })
		for (const empire of group) setNet({ state, empire, energy: empire === 3 ? 0 : 1000 })
		SESSION.refreshCouncil({ state })
		const id = unanimousRow({ state, group })
		expect(proposal({ state, proposer: 0, id }).accepted).toBe(true)
		SESSION.open({ state })
		const expected = group.reduce((sum, empire) => sum + DIPLOMATIC_WEIGHT.of({ state, empire }) * (state.community.council.includes(empire) ? 1.5 : 1), 0)
		state.day = state.community.floor!.endDay
		monthly({ state })
		const record = state.community.history.at(-1)!
		expect(record.support + record.oppose + record.abstain).toBeCloseTo(expected, 6)
	})

	it("applies a passed resolution's modifiers to members only, removes them with a repeal, and moves the proposer's weight for 2200 days", () => {
		const group = [0, 1, 2]
		sessionWith({ state, group })
		const id = unanimousRow({ state, group })
		const row = RESOLUTIONS.row({ id })!
		const key = row.modifiers[0]!.key as keyof ReturnType<typeof MODIFIERS.of>
		const bare = (empire: number) => {
			MODIFIERS.invalidate()
			return MODIFIERS.of({ state, scope: { kind: "empire", empire } })
		}
		const before = { member: bare(1)[key] ?? 0, outsider: bare(5)[key] ?? 0, proposer: bare(0)["diplomatic-weight"] ?? 0 }
		expect(proposal({ state, proposer: 0, id }).accepted).toBe(true)
		decide({ state })
		expect(RESOLUTIONS.isActive({ state, id })).toBe(true)
		expect(bare(1)[key]).toBeCloseTo(before.member + row.modifiers[0]!.value, 8)
		expect(bare(5)[key] ?? 0).toBe(before.outsider)
		expect(bare(0)["diplomatic-weight"]).toBeCloseTo(before.proposer + 0.05, 8)
		const repeal = RESOLUTIONS.all().find((other) => other.repeal && other.cancels.includes(id))
		if (repeal !== undefined) {
			state.community.categoryUses = []
			expect(RESOLUTIONS.available({ state, empire: 0, id: repeal.id })).toBe(true)
			expect(proposal({ state, proposer: 0, id: repeal.id }).accepted).toBe(true)
			SESSION.open({ state })
			SESSION.tally({ state })
			if (state.community.history.at(-1)!.outcome === "passed") expect(RESOLUTIONS.isActive({ state, id })).toBe(false)
		}
		state.day += CONSTANTS.weightModifierDays
		monthly({ state })
		expect(state.community.weightEffects).toEqual([])
		expect(bare(0)["diplomatic-weight"] ?? 0).toBeCloseTo(before.proposer, 8)
	})

	it("sets faction reaction flags on every member for 360 days, readable by the faction demand predicates", () => {
		const group = [0, 1, 2]
		sessionWith({ state, group })
		const { id, ethic } = flaggedRow()
		for (const empire of group) state.governments[empire]!.ethics = [ethic]
		const flags = RESOLUTIONS.reactions({ id })
		const entry = QUEUE.enqueue({ state, empire: 0, id, target: -1 })
		state.community.queue = []
		state.community.floor = { id, proposer: 0, day: state.day, endDay: state.day + CONSTANTS.resolutionVoteTimer, vetoer: SESSION.NO_VETOER, target: -1, votes: entry.votes }
		SESSION.tally({ state })
		expect(state.community.history.at(-1)!.outcome).toBe("passed")
		const context = OFFERS.context({ state, empire: 0 })
		expect(context.resolutionFlags).toEqual(flags)
		for (const flag of flags) expect(CONDITIONS.evaluate({ predicate: { op: "resolution-flag", value: flag }, context })).toBe(true)
		expect(OFFERS.context({ state, empire: 5 }).resolutionFlags).toEqual([])
		state.day += CONSTANTS.flagDays
		monthly({ state })
		expect(OFFERS.context({ state, empire: 0 }).resolutionFlags).toEqual([])
		OBSERVED.flags = { id, flags }
	})

	it("reads the community in the condition context: formed, member, council and active resolutions", () => {
		const formed = (empire: number) => CONDITIONS.evaluate({ predicate: { op: "community-formed", value: true }, context: OFFERS.context({ state, empire }) })
		const member = (empire: number) => CONDITIONS.evaluate({ predicate: { op: "community-member", value: true }, context: OFFERS.context({ state, empire }) })
		const council = (empire: number) => CONDITIONS.evaluate({ predicate: { op: "on-council", value: true }, context: OFFERS.context({ state, empire }) })
		const politics = TABLES.traditions().trees.find((tree) => tree.id === "politics")!
		const adoptable = (empire: number) => CONDITIONS.evaluate({ predicate: politics.adoptPossible, context: OFFERS.context({ state, empire }) })
		expect([formed(0), member(0), council(0), adoptable(3)]).toEqual([false, false, false, false])
		convene({ state, group: [0, 1, 2] })
		state.community.councilSize = 3
		SESSION.refreshCouncil({ state })
		expect([formed(0), member(0), council(0), member(3), formed(3), adoptable(3)]).toEqual([true, true, true, false, true, true])
		state.community.active.push({ id: "galactic-market-form", proposer: 0, day: 0, target: -1 })
		expect(CONDITIONS.evaluate({ predicate: { op: "resolution-active", value: "galactic-market-form" }, context: OFFERS.context({ state, empire: 0 }) })).toBe(true)
	})

	it("rotates a federation's presidency by diplomatic weight and opens the galactic market when its resolution is active", () => {
		const federation = FEDERATIONS.create({ state, type: "standard", founder: 0, partner: 1 })
		FEDERATIONS.join({ state, federation, empire: 2 })
		setNet({ state, empire: 1, energy: 100 })
		setNet({ state, empire: 2, energy: 4000 })
		expect(MARKET.venue({ state, empire: 0 })).toBe("internal")
		state.day += 20 * YEAR_DAYS
		for (const step of FEDERATIONS.registration.monthlySteps) step({ state })
		expect(federation.president).toBe(2)
		state.community.active.push({ id: "galactic-market-form", proposer: 0, day: 0, target: -1 })
		expect(MARKET.venue({ state, empire: 0 })).toBe("galactic")
		expect(COMMUNITY.resolutionActive({ state, id: "galactic-market-form" })).toBe(true)
	})

	it("proposes through the AI into the queue, one per member and only at weight 8, and joins willing empires that can pay", () => {
		sessionWith({ state, group: [0, 1, 2] })
		RELATIONS.meet({ state, a: 3, b: 0 })
		const reachable = state.community.members.filter((empire) => RESOLUTIONS.proposable({ state, empire }).some((option) => option.weight >= CONSTANTS.resolutionVoteProposeThreshold))
		AI_COMMUNITY.step({ state })
		expect(state.community.members).toEqual([0, 1, 2, 3])
		expect(state.community.floor).toBeNull()
		for (const entry of state.community.queue) {
			expect(RESOLUTIONS.proposable({ state, empire: entry.proposer }).some((option) => option.id === entry.id && option.weight >= CONSTANTS.resolutionVoteProposeThreshold)).toBe(true)
			expect(entry.votes.find((vote) => vote.empire === entry.proposer)).toMatchObject({ stance: "support" })
		}
		expect(new Set(state.community.queue.map((entry) => entry.proposer)).size).toBe(state.community.queue.length)
		OBSERVED.aiReachable = reachable.length
	})

	it("survives serialization with its records", () => {
		sessionWith({ state, group: [0, 1, 2] })
		const id = unanimousRow({ state, group: [0, 1, 2] })
		proposal({ state, proposer: 0, id })
		monthly({ state })
		const copy = restore(state)
		expect(copy.community).toEqual(state.community)
		expect(STATE.hash(copy)).toBe(STATE.hash(state))
	})
})
