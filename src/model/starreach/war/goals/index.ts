import type { GoalRef, OfferGoalRef } from "@/model/starreach/war/goals/types"
import { TABLES } from "@/model/starreach/tables"
import type { WarGoalKind, WarGoalRow } from "@/model/starreach/tables/types"

const ROWS = new Map<WarGoalKind, WarGoalRow>(TABLES.war().warGoals.map((row) => [row.id, row]))
const DEFENDER_DEFAULT = TABLES.war().warGoals.find((row) => row.defenderDefault)!.id

function has({ goal }: GoalRef): boolean {
	return ROWS.has(goal)
}

function row({ goal }: GoalRef): WarGoalRow {
	const found = ROWS.get(goal)
	if (found === undefined) throw new Error(`no war goal ${goal}`)
	return found
}

function defenderGoal({ goal }: GoalRef): WarGoalKind {
	const forced = row({ goal }).defenderGoal
	return forced === "" ? DEFENDER_DEFAULT : forced
}

function allows({ goal, offer }: OfferGoalRef): boolean {
	return !row({ goal }).forbiddenPeaceOffers.includes(offer)
}

function claimless({ goal }: GoalRef): boolean {
	const found = row({ goal })
	return found.totalWar && found.casusBelli !== "containment"
}

export const WAR_GOALS = { has, row, defenderGoal, allows, claimless }
