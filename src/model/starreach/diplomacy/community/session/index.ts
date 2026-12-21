import { BALLOT } from "@/model/starreach/diplomacy/community/ballot"
import type { Ballot } from "@/model/starreach/diplomacy/community/ballot/types"
import { COUNCIL } from "@/model/starreach/diplomacy/community/council"
import { FAVORS } from "@/model/starreach/diplomacy/community/favors"
import { ACTOR_ROSTER } from "@/model/starreach/actors/roster"
import { ENACTMENT } from "@/model/starreach/diplomacy/community/effects"
import { APEX } from "@/model/starreach/evolutionary-predators/apex"
import { QUEUE } from "@/model/starreach/diplomacy/community/queue"
import { RESOLUTIONS } from "@/model/starreach/diplomacy/community/resolutions"
import type { CostRef, EmergencyRef, PayRef, ProposeRef, ProposerEffectRef, SettleRef, StanceOpinionRef, StartRef, UseRef, VetoRef } from "@/model/starreach/diplomacy/community/session/types"
import type { ResolutionOutcome, StateRef } from "@/model/starreach/diplomacy/community/types"
import { OPINION } from "@/model/starreach/diplomacy/relations/opinion"
import { TABLES } from "@/model/starreach/tables"
import { PROJECTS } from "@/model/starreach/territory/projects"

const CONSTANTS = TABLES.community().constants[0]
const SUPPORTED = "supported-resolution"
const OPPOSED = "opposed-resolution"
const VETOED = "vetoed-resolution"
const EMERGENCY = "emergency-measure"
const NO_VETOER = -1
const QUID_PRO_QUO = "politics-quid-pro-quo" // galcom.300 (events/galactic_community_events.txt:1721-1748), fired by on_resolution_passed (common/on_actions/00_on_actions.txt:4494)
const PERCENT = 100

function costOf({ id }: CostRef): number {
	return RESOLUTIONS.row({ id })!.cost
}

function vetoCostOf({ id }: CostRef): number {
	return costOf({ id }) * CONSTANTS.defaultVetoCostMult
}

function refreshCouncil({ state }: StateRef): void {
	COUNCIL.refresh({ state })
}

function recordUse({ state, category }: UseRef): void {
	const found = state.community.categoryUses.find((use) => use.category === category)
	if (found === undefined) state.community.categoryUses.push({ category, day: state.day })
	else found.day = state.day
}

function pay({ state, empire, amount }: PayRef & { amount: number }): void {
	PROJECTS.charge({ state, empire, cost: { resource: "influence", amount } })
}

function propose({ state, empire, id, target }: ProposeRef): void {
	pay({ state, empire, amount: costOf({ id }) })
	QUEUE.enqueue({ state, empire, id, target })
}

function start({ state, entry }: StartRef): void {
	const { community } = state
	community.queue = community.queue.filter((held) => held !== entry)
	community.floor = { id: entry.id, proposer: entry.proposer, day: state.day, endDay: state.day + CONSTANTS.resolutionVoteTimer, vetoer: NO_VETOER, target: entry.target, votes: entry.votes }
	community.sessions += 1
	community.vetoed = []
	community.revision += 1
	refreshCouncil({ state })
}

function open({ state }: StateRef): boolean {
	QUEUE.drop({ state })
	const head = QUEUE.ranked({ state })[0]
	if (head === undefined) return false
	start({ state, entry: head })
	return true
}

function emergency({ state, empire, id }: EmergencyRef): void {
	const entry = QUEUE.find({ state, id })!
	const { community } = state
	const last = community.emergencies.find((use) => use.empire === empire)
	if (last === undefined) community.emergencies.push({ empire, day: state.day })
	else last.day = state.day
	OPINION.add({ state, holder: entry.proposer, target: empire, modifier: EMERGENCY })
	start({ state, entry })
}

function veto({ state, empire }: VetoRef): void {
	const { community } = state
	const floor = community.floor!
	pay({ state, empire, amount: vetoCostOf({ id: floor.id }) })
	floor.vetoer = empire
	community.vetoed.push(empire)
	community.vetoes = [...community.vetoes.filter((use) => use.empire !== empire), { empire, day: state.day }]
	settle({ state, outcome: "vetoed", ballot: ballotOf({ state }) })
}

function freeze({ state, empire, id }: EmergencyRef): void {
	pay({ state, empire, amount: CONSTANTS.freezeResolutionCost })
	QUEUE.freeze({ state, id })
}

function ballotOf({ state }: StateRef): Ballot {
	return BALLOT.count({ state, votes: state.community.floor!.votes })
}

function opinionsFrom({ state, ballot, target, modifiers }: StanceOpinionRef): void {
	for (const vote of ballot.votes) {
		if (vote.empire === target || vote.stance === "abstain") continue
		const modifier = vote.stance === "support" ? modifiers.support : modifiers.oppose
		if (modifier !== null) OPINION.add({ state, holder: vote.empire, target, modifier })
	}
}

function weightEffect({ state, proposer, value }: ProposerEffectRef): void {
	state.community.weightEffects.push({ empire: proposer, value, until: state.day + CONSTANTS.weightModifierDays })
}

function enact({ state }: StateRef): void {
	const { community } = state
	const floor = community.floor!
	const row = RESOLUTIONS.row({ id: floor.id })!
	if (row.repeal) community.active = community.active.filter((entry) => !row.cancels.includes(entry.id))
	else community.active.push({ id: floor.id, proposer: floor.proposer, day: state.day, target: floor.target })
	ENACTMENT.enact({ state, row, target: floor.target })
	recordUse({ state, category: row.category })
	for (const empire of community.members) {
		for (const flag of RESOLUTIONS.reactions({ id: floor.id })) community.flags.push({ empire, flag, until: state.day + CONSTANTS.flagDays })
	}
}

function quidProQuo({ state, ballot, proposer }: { state: StateRef["state"]; ballot: Ballot; proposer: number }): void {
	for (const vote of ballot.votes) {
		if (vote.stance !== "support" || vote.empire === proposer || !state.traditions[vote.empire]?.marks.includes(QUID_PRO_QUO)) continue
		FAVORS.add({ state, holder: vote.empire, from: proposer, amount: 1 })
	}
}

function supportShare({ ballot }: { ballot: Ballot }): number {
	const total = ballot.support + ballot.oppose + ballot.abstain
	return total === 0 ? 0 : (ballot.support / total) * PERCENT
}

function nearThreshold({ score }: { score: number }): boolean {
	const delta = CONSTANTS.resolutionUseFavorsThresholdDelta
	return Math.abs(score - CONSTANTS.resolutionVoteSupportThreshold) <= delta || Math.abs(score - CONSTANTS.resolutionVoteAbstainThreshold) <= delta
}

function aiFavors({ state }: StateRef): void {
	const { floor, members } = state.community
	if (floor === null) return
	const share = supportShare({ ballot: ballotOf({ state }) })
	for (const vote of floor.votes) {
		const holder = vote.empire
		if (!members.includes(holder) || !ACTOR_ROSTER.runsAi({ state, empire: holder }) || vote.stance === "abstain") continue
		if (vote.stance === "support" ? share > CONSTANTS.maxSupportPercentageForFavorsSupporting : share < CONSTANTS.minSupportPercentageForFavorsOpposing) continue
		if (!nearThreshold({ score: RESOLUTIONS.score({ state, empire: holder, proposer: floor.proposer, id: floor.id, target: floor.target }) })) continue
		for (const entry of [...state.community.favors]) {
			if (entry.holder !== holder) continue
			const count = Math.min(entry.amount, CONSTANTS.favorsPerResolutionCap - FAVORS.used({ state, empire: holder, resolution: floor.id }))
			if (count > 0 && PROJECTS.affordable({ state, empire: holder, cost: { resource: "influence", amount: FAVORS.cost({ count }) } })) FAVORS.call({ state, holder, from: entry.from, resolution: floor.id, count })
		}
	}
}

function settle({ state, outcome, ballot }: SettleRef): void {
	const { community } = state
	const floor = community.floor!
	if (outcome === "passed") {
		enact({ state })
		quidProQuo({ state, ballot, proposer: floor.proposer })
	}
	weightEffect({ state, proposer: floor.proposer, value: outcome === "passed" ? CONSTANTS.passedWeight : CONSTANTS.failedWeight })
	if (outcome === "vetoed") {
		opinionsFrom({ state, ballot, target: floor.vetoer, modifiers: { support: VETOED, oppose: null } })
	} else opinionsFrom({ state, ballot, target: floor.proposer, modifiers: { support: SUPPORTED, oppose: OPPOSED } })
	community.history.push({
		id: floor.id,
		proposer: floor.proposer,
		day: state.day,
		outcome,
		target: floor.target,
		support: ballot.support,
		oppose: ballot.oppose,
		abstain: ballot.abstain,
		vetoer: floor.vetoer,
	})
	if (outcome !== "passed") APEX.resolutionFailed({ state, proposer: floor.proposer, opposed: ballot.votes.filter((vote) => vote.stance === "oppose").map((vote) => vote.empire) })
	community.floor = null
	community.nextSessionDay = state.day + CONSTANTS.senateRecessTimer
	community.revision += 1
}

function outcomeOf({ ballot }: { ballot: Ballot }): ResolutionOutcome {
	return ballot.support > ballot.oppose ? "passed" : "failed"
}

function tally({ state }: StateRef): void {
	const ballot = ballotOf({ state })
	settle({ state, outcome: outcomeOf({ ballot }), ballot })
}

function endEarly({ state, empire }: PayRef): void {
	pay({ state, empire, amount: CONSTANTS.endSenateSessionCost })
	tally({ state })
}

function advance({ state }: StateRef): void {
	const { floor } = state.community
	if (floor !== null) {
		aiFavors({ state })
		if (state.day >= floor.endDay) tally({ state })
		return
	}
	if (state.day >= state.community.nextSessionDay) open({ state })
}

export const SESSION = { NO_VETOER, costOf, vetoCostOf, refreshCouncil, propose, open, emergency, veto, freeze, endEarly, ballotOf, tally, advance }
