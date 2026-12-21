import type { BorrowRef, CallRef, ChangeRef, EntryRef, HeldRef, UsedRef } from "@/model/starreach/diplomacy/community/favors/types"
import { DIPLOMATIC_WEIGHT } from "@/model/starreach/diplomacy/community/weight"
import type { CastVote } from "@/model/starreach/diplomacy/community/types"
import { TABLES } from "@/model/starreach/tables"
import { PROJECTS } from "@/model/starreach/territory/projects"

const CONSTANTS = TABLES.community().constants[0]

function held({ state, holder, from }: HeldRef): number {
	return state.community.favors.find((entry) => entry.holder === holder && entry.from === from)?.amount ?? 0
}

function add({ state, holder, from, amount }: ChangeRef): void {
	if (holder === from) return
	const next = Math.max(0, Math.min(CONSTANTS.favorCap, held({ state, holder, from }) + amount))
	const found = state.community.favors.find((entry) => entry.holder === holder && entry.from === from)
	if (found === undefined) state.community.favors.push({ holder, from, amount: next })
	else found.amount = next
	state.community.favors = state.community.favors.filter((entry) => entry.amount > 0)
}

function entryOf({ state, resolution }: EntryRef): { votes: CastVote[] } | undefined {
	return state.community.queue.find((entry) => entry.id === resolution) ?? (state.community.floor?.id === resolution ? state.community.floor : undefined)
}

function used({ state, empire, resolution }: UsedRef): number {
	const vote = entryOf({ state, resolution })?.votes.find((entry) => entry.empire === empire)
	return vote === undefined ? 0 : vote.favors.reduce((sum, call) => sum + call.count, 0)
}

function borrowed({ state, calls }: BorrowRef): number {
	return calls.reduce((sum, call) => sum + call.count * CONSTANTS.borrowedDiploWeightFavorMult * DIPLOMATIC_WEIGHT.of({ state, empire: call.from }), 0)
}

function cost({ count }: Pick<CallRef, "count">): number {
	return count * CONSTANTS.borrowFavorCost
}

function call({ state, holder, from, resolution, count }: CallRef): void {
	PROJECTS.charge({ state, empire: holder, cost: { resource: "influence", amount: cost({ count }) } })
	add({ state, holder, from, amount: -count })
	const vote = entryOf({ state, resolution })!.votes.find((entry) => entry.empire === holder)!
	const found = vote.favors.find((entry) => entry.from === from)
	if (found === undefined) vote.favors.push({ from, count })
	else found.count += count
	state.community.revision += 1
}

export const FAVORS = { held, add, used, borrowed, cost, call }
