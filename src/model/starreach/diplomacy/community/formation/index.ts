import { ACTOR_ROSTER } from "@/model/starreach/actors/roster"
import { ACTOR_SCHEDULE } from "@/model/starreach/actors/schedule"
import { CONDITIONS } from "@/model/starreach/conditions"
import { MEMBERSHIP } from "@/model/starreach/diplomacy/community/membership"
import type { BallotRef, EmpireRef, FormationRef, ShareRef, VoteRef } from "@/model/starreach/diplomacy/community/formation/types"
import { RELATIONS } from "@/model/starreach/diplomacy/relations"
import { OFFERS } from "@/model/starreach/research/offers"
import { STATE } from "@/model/starreach/state"
import { TABLES } from "@/model/starreach/tables"

const TABLE = TABLES.community()
const CONSTANTS = TABLE.constants[0]
const NONE = -1
const GESTALT = ["hive", "machine"]

function playable({ state }: FormationRef): number[] {
	return Array.from(state.galaxy.homes.keys()).filter((empire) => ACTOR_ROSTER.kindOf({ state, empire }) === "regular")
}

function homicidal({ state, empire }: EmpireRef): boolean {
	return MEMBERSHIP.homicidal({ state, empire })
}

function contactShare({ state, empire }: EmpireRef): number {
	const others = playable({ state }).filter((other) => other !== empire)
	return others.length === 0 ? 0 : others.filter((other) => RELATIONS.hasContact({ state, a: empire, b: other })).length / others.length
}

function qualifiers({ state, share }: ShareRef): number[] {
	return playable({ state }).filter((empire) => !homicidal({ state, empire }) && !GESTALT.includes(OFFERS.context({ state, empire }).authorityKind) && contactShare({ state, empire }) >= share)
}

function enough({ state }: FormationRef): boolean {
	return playable({ state }).filter((empire) => !homicidal({ state, empire })).length >= CONSTANTS.formationMinPlayable
}

function ayeOf({ state, empire, table }: VoteRef): boolean {
	const context = OFFERS.context({ state, empire })
	const weights = TABLE.formation[table]
	const aye = CONDITIONS.weight({ weight: weights.aye, context })
	const nay = CONDITIONS.weight({ weight: weights.nay, context })
	return ACTOR_SCHEDULE.roll({ state, chance: aye / (aye + nay) })
}

function ballot({ state, voters }: BallotRef): void {
	const { formation } = state.community
	for (const empire of voters) {
		if (ayeOf({ state, empire, table: "vote" })) formation.ayes.push(empire)
		else formation.nays.push(empire)
	}
}

function callVote({ state, share }: ShareRef): boolean {
	const picked = qualifiers({ state, share })
	if (picked.length === 0) return false
	const lead = picked[Math.floor(STATE.rng({ state }).random() * picked.length)]!
	const voters = [lead, ...playable({ state }).filter((empire) => empire !== lead && RELATIONS.hasContact({ state, a: lead, b: empire }) && !homicidal({ state, empire }))]
	state.community.formation.ayes = []
	state.community.formation.nays = []
	ballot({ state, voters })
	state.community.formation.voteDay = state.day + CONSTANTS.formationVoteDays
	return true
}

function begin({ state }: FormationRef): void {
	const { formation } = state.community
	if (formation.begun || !ACTOR_SCHEDULE.yearly({ state }) || !enough({ state })) return
	if (callVote({ state, share: CONSTANTS.formationCommsFirst })) formation.begun = true
}

function count({ state }: FormationRef): void {
	const { community } = state
	const { formation } = community
	if (formation.voteDay === NONE || state.day < formation.voteDay) return
	formation.voteDay = NONE
	if (formation.ayes.length >= CONSTANTS.formationMinPlayable) {
		MEMBERSHIP.found({ state, group: formation.ayes })
		formation.inviteDay = state.day + CONSTANTS.inviteFirstDays
		return
	}
	formation.failed = true
	formation.retryDay = state.day + CONSTANTS.formationRetryDays
}

function retry({ state }: FormationRef): void {
	const { formation } = state.community
	if (formation.retryDay === NONE || state.day < formation.retryDay) return
	if (enough({ state }) && callVote({ state, share: CONSTANTS.formationCommsRetry })) formation.retryDay = NONE
	else formation.retryDay = state.day + CONSTANTS.formationRetryDays
}

function invite({ state }: FormationRef): void {
	const { community } = state
	const { formation } = community
	if (!community.formed || formation.inviteDay === NONE || state.day < formation.inviteDay) return
	formation.inviteDay = state.day + CONSTANTS.inviteRepeatDays
	for (const empire of playable({ state })) {
		if (MEMBERSHIP.isMember({ state, empire }) || formation.nays.includes(empire) || !MEMBERSHIP.inContactWithMember({ state, empire })) continue
		if (homicidal({ state, empire }) || !ayeOf({ state, empire, table: "invite" })) formation.nays.push(empire)
		else MEMBERSHIP.admit({ state, empire })
	}
}

function month({ state }: FormationRef): void {
	if (!state.community.formed) {
		begin({ state })
		count({ state })
		retry({ state })
		return
	}
	invite({ state })
}

export const FORMATION = { month }
