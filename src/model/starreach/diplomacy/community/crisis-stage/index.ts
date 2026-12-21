import { ACTOR_SCHEDULE } from "@/model/starreach/actors/schedule"
import type { StateRef } from "@/model/starreach/diplomacy/community/types"
import type { CompareRef, StageRef } from "@/model/starreach/diplomacy/community/crisis-stage/types"
import { GALACTIC_FLAGS } from "@/model/starreach/diplomacy/community/flags"
import { TABLES } from "@/model/starreach/tables"

const ROWS = TABLES.community().crisisStages
const STAGES = [1, 2, 3, 4]
const FLAG_PREFIX = "crisis_stage_"
const PERMANENT = 0

function held({ state }: StateRef): number {
	return STAGES.find((stage) => GALACTIC_FLAGS.has({ state, flag: `${FLAG_PREFIX}${stage}` })) ?? 0
}

function set({ state, stage }: StageRef): void {
	for (const other of STAGES) {
		if (other !== stage) GALACTIC_FLAGS.clear({ state, flag: `${FLAG_PREFIX}${other}` })
	}
	if (stage > 0) GALACTIC_FLAGS.set({ state, flag: `${FLAG_PREFIX}${stage}`, days: PERMANENT })
}

function holds({ left, cmp, right }: CompareRef): boolean {
	if (cmp === ">") return left > right
	if (cmp === ">=") return left >= right
	if (cmp === "<") return left < right
	return left <= right
}

function share({ state }: StateRef): number {
	const { systemOwner } = state.galaxy
	const crisis = state.actors.crisis.empire
	return systemOwner.reduce((count, owner) => count + (owner === crisis ? 1 : 0), 0) / Math.max(1, systemOwner.length)
}

function month({ state }: StateRef): void {
	const record = state.actors.crisis
	const current = held({ state })
	if (record.empire < 0 || record.defeated) {
		if (current !== 0) set({ state, stage: 0 })
		return
	}
	const crisisShare = share({ state })
	for (const row of ROWS) {
		if (row.type !== record.type || row.from !== current || !holds({ left: crisisShare, cmp: row.cmp, right: row.value })) continue
		if (row.months > 0 && !ACTOR_SCHEDULE.roll({ state, chance: ACTOR_SCHEDULE.monthlyChance({ meanMonths: row.months }) })) continue
		set({ state, stage: row.to })
		return
	}
}

export const CRISIS_STAGE = { held, month }
