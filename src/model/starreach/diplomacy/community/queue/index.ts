import { ACTOR_ROSTER } from "@/model/starreach/actors/roster"
import { BALLOT } from "@/model/starreach/diplomacy/community/ballot"
import type { CastRef, EnqueueRef, FreezeRef, PendingRef, ProposalFindRef, ReviewRef, StanceOfRef } from "@/model/starreach/diplomacy/community/queue/types"
import { RESOLUTIONS } from "@/model/starreach/diplomacy/community/resolutions"
import type { Stance } from "@/model/starreach/diplomacy/community/resolutions/types"
import type { Proposal, StateRef } from "@/model/starreach/diplomacy/community/types"
import { TABLES } from "@/model/starreach/tables"

const CONSTANTS = TABLES.community().constants[0]
const DAYS_PER_MONTH = 30

function find({ state, id }: ProposalFindRef): Proposal | undefined {
	return state.community.queue.find((entry) => entry.id === id)
}

function pending({ state, empire }: PendingRef): boolean {
	return state.community.queue.some((entry) => entry.proposer === empire)
}

function cast({ state, entry, empire, stance }: CastRef): void {
	const held = entry.votes.find((vote) => vote.empire === empire)
	if (held === undefined) entry.votes.push({ empire, stance, day: state.day, favors: [] })
	else if (held.stance !== stance) {
		held.stance = stance
		held.day = state.day
	}
}

function stanceOf({ state, empire, entry, onFloor }: StanceOfRef): Stance {
	const stance = RESOLUTIONS.stance({ score: RESOLUTIONS.score({ state, empire, proposer: entry.proposer, id: entry.id, target: entry.target }) })
	return stance === "abstain" && !onFloor ? "oppose" : stance
}

function review({ state, entry, onFloor }: ReviewRef): void {
	for (const empire of state.community.members) {
		if (empire === entry.proposer || !ACTOR_ROSTER.runsAi({ state, empire })) continue
		const held = entry.votes.find((vote) => vote.empire === empire)
		if (held !== undefined && state.day - held.day < CONSTANTS.changeVoteCooldown) continue
		cast({ state, entry, empire, stance: stanceOf({ state, empire, entry, onFloor }) })
	}
}

function enqueue({ state, empire, id, target }: EnqueueRef): Proposal {
	const entry: Proposal = { id, proposer: empire, day: state.day, target, frozenUntil: -1, votes: [{ empire, stance: "support", day: state.day, favors: [] }] }
	state.community.queue.push(entry)
	review({ state, entry, onFloor: false })
	return entry
}

function withdraw({ state, empire }: PendingRef): void {
	state.community.queue = state.community.queue.filter((entry) => entry.proposer !== empire)
}

function frozen({ state, entry }: { state: StateRef["state"]; entry: Proposal }): boolean {
	return entry.frozenUntil > state.day
}

function freeze({ state, id }: FreezeRef): void {
	const entry = find({ state, id })
	if (entry !== undefined) entry.frozenUntil = state.day + CONSTANTS.communityFreezeResolutionMonths * DAYS_PER_MONTH
}

function drop({ state }: StateRef): void {
	state.community.queue = state.community.queue.filter((entry) => state.community.members.includes(entry.proposer) && RESOLUTIONS.available({ state, empire: entry.proposer, id: entry.id }))
}

function ranked({ state }: StateRef): Proposal[] {
	return state.community.queue
		.filter((entry) => !frozen({ state, entry }))
		.map((entry) => ({ entry, support: BALLOT.count({ state, votes: entry.votes }).support }))
		.sort((a, b) => b.support - a.support || a.entry.day - b.entry.day || a.entry.id.localeCompare(b.entry.id))
		.map((item) => item.entry)
}

function reviewAll({ state }: StateRef): void {
	for (const entry of state.community.queue) review({ state, entry, onFloor: false })
}

export const QUEUE = { find, pending, cast, stanceOf, review, reviewAll, enqueue, withdraw, frozen, freeze, drop, ranked }
