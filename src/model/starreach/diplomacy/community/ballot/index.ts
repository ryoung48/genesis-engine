import type { Ballot, CountRef, PowerRef, VotedRef } from "@/model/starreach/diplomacy/community/ballot/types"
import { FAVORS } from "@/model/starreach/diplomacy/community/favors"
import { DIPLOMATIC_WEIGHT } from "@/model/starreach/diplomacy/community/weight"
import { TABLES } from "@/model/starreach/tables"

const CONSTANTS = TABLES.community().constants[0]

function power({ state, empire }: PowerRef): number {
	const seat = state.community.council.includes(empire) ? CONSTANTS.councilDiplomacyWeightModifier : 1
	return DIPLOMATIC_WEIGHT.of({ state, empire }) * seat
}

function voted({ state, vote }: VotedRef): number {
	return power({ state, empire: vote.empire }) + FAVORS.borrowed({ state, calls: vote.favors })
}

function count({ state, votes }: CountRef): Ballot {
	const counted = votes.filter((vote) => state.community.members.includes(vote.empire)).map((vote) => ({ empire: vote.empire, stance: vote.stance, power: voted({ state, vote }) }))
	const sum = (kind: Ballot["votes"][number]["stance"]): number => counted.filter((vote) => vote.stance === kind).reduce((total, vote) => total + vote.power, 0)
	return { votes: counted, support: sum("support"), oppose: sum("oppose"), abstain: sum("abstain") }
}

export const BALLOT = { power, count }
