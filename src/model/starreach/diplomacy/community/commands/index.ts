import type { CostRef, FavorCheckRef, JoinRef, ProposalCheckRef, RejectRef, ResolutionCheckRef, ValidatorResult, VoteCheckRef } from "@/model/starreach/diplomacy/community/commands/types"
import { FAVORS } from "@/model/starreach/diplomacy/community/favors"
import { MEMBERSHIP } from "@/model/starreach/diplomacy/community/membership"
import { OFFICES } from "@/model/starreach/diplomacy/community/offices"
import { QUEUE } from "@/model/starreach/diplomacy/community/queue"
import { RESOLUTIONS } from "@/model/starreach/diplomacy/community/resolutions"
import { TARGETS } from "@/model/starreach/diplomacy/community/targets"
import { SESSION } from "@/model/starreach/diplomacy/community/session"
import type { CommunityParams } from "@/model/starreach/diplomacy/community/types"
import { TABLES } from "@/model/starreach/tables"
import { PROJECTS } from "@/model/starreach/territory/projects"

const CONSTANTS = TABLES.community().constants[0]
const ok: ValidatorResult = { accepted: true }

function reject({ reason }: RejectRef): ValidatorResult {
	return { accepted: false, reason }
}

function affords({ state, empire, amount }: CostRef): boolean {
	return PROJECTS.affordable({ state, empire, cost: { resource: "influence", amount } })
}

function validateJoin({ state, empire }: JoinRef): ValidatorResult {
	if (!state.community.formed) return reject({ reason: "not-formed" })
	if (MEMBERSHIP.isMember({ state, empire })) return reject({ reason: "already-member" })
	if (MEMBERSHIP.isSubject({ state, empire })) return reject({ reason: "is-subject" })
	if (!MEMBERSHIP.willing({ state, empire })) return reject({ reason: "unwilling" })
	if (MEMBERSHIP.recentlyLeft({ state, empire })) return reject({ reason: "left-recently" })
	if (!MEMBERSHIP.inContactWithMember({ state, empire })) return reject({ reason: "no-contact" })
	return affords({ state, empire, amount: CONSTANTS.joinCommunityInfluenceCost }) ? ok : reject({ reason: "unaffordable" })
}

function validateLeave({ state, empire }: JoinRef): ValidatorResult {
	if (!MEMBERSHIP.isMember({ state, empire })) return reject({ reason: "not-member" })
	return affords({ state, empire, amount: MEMBERSHIP.leaveCost({ state, empire }) }) ? ok : reject({ reason: "unaffordable" })
}

function validatePropose({ state, empire, resolution, target }: ProposalCheckRef): ValidatorResult {

	if (!MEMBERSHIP.isMember({ state, empire })) return reject({ reason: "not-member" })
	if (QUEUE.pending({ state, empire })) return reject({ reason: "already-pending" })
	const row = RESOLUTIONS.row({ id: resolution })
	if (row === undefined) return reject({ reason: "unknown-resolution" })
	if (QUEUE.find({ state, id: resolution }) !== undefined || state.community.floor?.id === resolution) return reject({ reason: "already-proposed" })
	if (!RESOLUTIONS.categoryReady({ state, category: row.category })) return reject({ reason: "category-cooldown" })
	if (!RESOLUTIONS.available({ state, empire, id: resolution })) return reject({ reason: "resolution-unavailable" })
	if (!TARGETS.valid({ state, proposer: empire, rule: row.targetRule, target })) return reject({ reason: "invalid-target" })
	return affords({ state, empire, amount: row.cost }) ? ok : reject({ reason: "unaffordable" })
}

function validateVote({ state, empire, resolution, stance }: VoteCheckRef): ValidatorResult {
	const { community } = state
	if (!MEMBERSHIP.isMember({ state, empire })) return reject({ reason: "not-member" })
	const entry = QUEUE.find({ state, id: resolution }) ?? (community.floor?.id === resolution ? community.floor : undefined)
	if (entry === undefined) return reject({ reason: "not-queued" })
	if (entry.proposer === empire) return reject({ reason: "own-resolution" })
	const held = entry.votes.find((vote) => vote.empire === empire)
	if (held === undefined || held.stance === stance) return ok
	return state.day - held.day < CONSTANTS.changeVoteCooldown ? reject({ reason: "cannot-change-vote" }) : ok
}

function validateWithdraw({ state, empire }: JoinRef): ValidatorResult {
	if (!MEMBERSHIP.isMember({ state, empire })) return reject({ reason: "not-member" })
	return QUEUE.pending({ state, empire }) ? ok : reject({ reason: "not-proposer" })
}

function validateEmergency({ state, empire, resolution }: ResolutionCheckRef): ValidatorResult {
	const { community } = state
	if (!MEMBERSHIP.isMember({ state, empire })) return reject({ reason: "not-member" })
	if (community.floor !== null) return reject({ reason: "session-in-progress" })
	if (!community.council.includes(empire) || !CONSTANTS.defaultCouncilEmergencyMeasures) return reject({ reason: "not-councilor" })
	const entry = QUEUE.find({ state, id: resolution })
	if (entry === undefined) return reject({ reason: "not-queued" })
	if (entry.proposer === empire) return reject({ reason: "own-resolution" })
	if (QUEUE.frozen({ state, entry })) return reject({ reason: "frozen" })
	const last = community.emergencies.find((use) => use.empire === empire)
	return last !== undefined && state.day - last.day < CONSTANTS.emergencyMeasuresCooldown ? reject({ reason: "emergency-cooldown" }) : ok
}

function validateFreeze({ state, empire, resolution }: ResolutionCheckRef): ValidatorResult {
	if (!OFFICES.isCustodian({ state, empire })) return reject({ reason: "no-custodian" })
	const entry = QUEUE.find({ state, id: resolution })
	if (entry === undefined) return reject({ reason: "not-queued" })
	if (QUEUE.frozen({ state, entry })) return reject({ reason: "frozen" })
	return affords({ state, empire, amount: CONSTANTS.freezeResolutionCost }) ? ok : reject({ reason: "unaffordable" })
}

function validateEndSession({ state, empire }: JoinRef): ValidatorResult {
	const { floor } = state.community
	if (!OFFICES.isCustodian({ state, empire })) return reject({ reason: "no-custodian" })
	if (floor === null) return reject({ reason: "no-floor" })
	if (state.day - floor.day < CONSTANTS.resolutionVotePrematureTimer) return reject({ reason: "too-early" })
	return affords({ state, empire, amount: CONSTANTS.endSenateSessionCost }) ? ok : reject({ reason: "unaffordable" })
}

function validateVeto({ state, empire }: JoinRef): ValidatorResult {
	const { community } = state
	if (!MEMBERSHIP.isMember({ state, empire })) return reject({ reason: "not-member" })
	if (community.floor === null) return reject({ reason: "no-floor" })
	if (!community.council.includes(empire) || !community.councilVeto) return reject({ reason: "not-councilor" })
	if (community.floor.proposer === empire) return reject({ reason: "own-proposal" })
	if (community.vetoed.includes(empire)) return reject({ reason: "veto-used" })
	const last = community.vetoes.find((use) => use.empire === empire)
	if (last !== undefined && state.day - last.day < CONSTANTS.vetoCooldown) return reject({ reason: "veto-cooldown" })
	return affords({ state, empire, amount: SESSION.vetoCostOf({ id: community.floor.id }) }) ? ok : reject({ reason: "unaffordable" })
}

function validateFavor({ state, empire, resolution, from, count }: FavorCheckRef): ValidatorResult {
	const { community } = state
	if (!MEMBERSHIP.isMember({ state, empire })) return reject({ reason: "not-member" })
	const entry = QUEUE.find({ state, id: resolution }) ?? (community.floor?.id === resolution ? community.floor : undefined)
	if (entry === undefined) return reject({ reason: "not-queued" })
	const vote = entry.votes.find((held) => held.empire === empire)
	if (vote === undefined || vote.stance === "abstain") return reject({ reason: "no-stand" })
	if (!Number.isInteger(count) || count < 1 || FAVORS.held({ state, holder: empire, from }) < count) return reject({ reason: "no-favors" })
	if (FAVORS.used({ state, empire, resolution }) + count > CONSTANTS.favorsPerResolutionCap) return reject({ reason: "favor-cap" })
	return affords({ state, empire, amount: FAVORS.cost({ count }) }) ? ok : reject({ reason: "unaffordable" })
}

function validate({ state, command }: CommunityParams): ValidatorResult {
	if (state.stockpiles[command.empire] === undefined) return reject({ reason: "invalid-empire" })
	switch (command.kind) {
		case "join-community":
			return validateJoin({ state, empire: command.empire })
		case "leave-community":
			return validateLeave({ state, empire: command.empire })
		case "propose-resolution":
			return validatePropose({ state, empire: command.empire, resolution: command.resolution, target: command.target })
		case "veto-resolution":
			return validateVeto({ state, empire: command.empire })
		case "vote-resolution":
			return validateVote({ state, empire: command.empire, resolution: command.resolution, stance: command.stance })
		case "withdraw-resolution":
			return validateWithdraw({ state, empire: command.empire })
		case "emergency-measure":
			return validateEmergency({ state, empire: command.empire, resolution: command.resolution })
		case "freeze-resolution":
			return validateFreeze({ state, empire: command.empire, resolution: command.resolution })
		case "end-session":
			return validateEndSession({ state, empire: command.empire })
		case "call-in-favor":
			return validateFavor({ state, empire: command.empire, resolution: command.resolution, from: command.from, count: command.count })
	}
}

function apply({ state, command }: CommunityParams): void {
	switch (command.kind) {
		case "join-community":
			PROJECTS.charge({ state, empire: command.empire, cost: { resource: "influence", amount: CONSTANTS.joinCommunityInfluenceCost } })
			MEMBERSHIP.admit({ state, empire: command.empire })
			return
		case "leave-community":
			PROJECTS.charge({ state, empire: command.empire, cost: { resource: "influence", amount: MEMBERSHIP.leaveCost({ state, empire: command.empire }) } })
			MEMBERSHIP.depart({ state, empire: command.empire })
			return
		case "propose-resolution":
			SESSION.propose({ state, empire: command.empire, id: command.resolution, target: command.target })
			return
		case "veto-resolution":
			SESSION.veto({ state, empire: command.empire })
			return
		case "vote-resolution": {
			const entry = QUEUE.find({ state, id: command.resolution }) ?? state.community.floor!
			QUEUE.cast({ state, entry, empire: command.empire, stance: command.stance })
			return
		}
		case "withdraw-resolution":
			QUEUE.withdraw({ state, empire: command.empire })
			return
		case "emergency-measure":
			SESSION.emergency({ state, empire: command.empire, id: command.resolution })
			return
		case "freeze-resolution":
			SESSION.freeze({ state, empire: command.empire, id: command.resolution })
			return
		case "end-session":
			SESSION.endEarly({ state, empire: command.empire })
			return
		case "call-in-favor":
			FAVORS.call({ state, holder: command.empire, from: command.from, resolution: command.resolution, count: command.count })
			return
	}
}

export const COMMUNITY_COMMANDS = { validate, apply }
