import type { EmpireRef, StateRef } from "@/model/starreach/diplomacy/community/types"
import type { GroupRef } from "@/model/starreach/diplomacy/community/membership/types"
import { RELATIONS } from "@/model/starreach/diplomacy/relations"
import { OPINION } from "@/model/starreach/diplomacy/relations/opinion"
import { COST } from "@/model/starreach/research/cost"
import { TABLES } from "@/model/starreach/tables"

const TABLE = TABLES.community()
const CONSTANTS = TABLE.constants[0]
const FELLOW_MEMBER = "fellow-galcom-member"
const LEFT_MODIFIER = "left-community"

function isSubject({ state, empire }: EmpireRef): boolean {
	return RELATIONS.sources({ state, empire, kind: "subject" }).length > 0
}

function homicidal({ state, empire }: EmpireRef): boolean {
	return state.governments[empire]!.civics.some((civic) => TABLE.formation.homicidalCivics.includes(civic))
}

function willing({ state, empire }: EmpireRef): boolean {
	return !homicidal({ state, empire })
}

function isMember({ state, empire }: EmpireRef): boolean {
	return state.community.members.includes(empire)
}

function inContactWithMember({ state, empire }: EmpireRef): boolean {
	return state.community.members.some((member) => RELATIONS.hasContact({ state, a: empire, b: member }))
}

function recentlyLeft({ state, empire }: EmpireRef): boolean {
	return state.community.departures.some((departure) => departure.empire === empire)
}

function leaveCost({ state, empire }: EmpireRef): number {
	const scaled = CONSTANTS.leaveCommunityInfluenceCostFactor * COST.empireSize({ state, empire })
	return Math.min(CONSTANTS.leaveCommunityMaxInfluenceCost, Math.max(CONSTANTS.leaveCommunityMinInfluenceCost, scaled))
}

function admit({ state, empire }: EmpireRef): void {
	const { community } = state
	community.members = [...community.members, empire].sort((a, b) => a - b)
	community.revision += 1
}

function found({ state, group }: GroupRef): void {
	const { community } = state
	community.formed = true
	community.formedDay = state.day
	community.members = [...group].sort((a, b) => a - b)
	community.nextSessionDay = state.day + CONSTANTS.senateRecessTimer
	community.revision += 1
}

function depart({ state, empire }: EmpireRef): void {
	const { community } = state
	community.members = community.members.filter((member) => member !== empire)
	community.council = community.council.filter((member) => member !== empire)
	community.flags = community.flags.filter((flag) => flag.empire !== empire)
	community.departures.push({ empire, day: state.day })
	for (const member of community.members) OPINION.add({ state, holder: member, target: empire, modifier: LEFT_MODIFIER })
	community.revision += 1
}

function clearLeftOpinions({ state, empire }: EmpireRef): void {
	for (let holder = 0; holder < state.galaxy.homes.length; holder++) {
		if (holder !== empire) OPINION.setRecord({ state, holder, target: empire, modifier: LEFT_MODIFIER, value: 0 })
	}
}

function expireDepartures({ state }: StateRef): void {
	const { community } = state
	for (const departure of community.departures) {
		if (state.day - departure.day >= CONSTANTS.leftCommunityModifierTimer) clearLeftOpinions({ state, empire: departure.empire })
	}
	community.departures = community.departures.filter((departure) => state.day - departure.day < CONSTANTS.leftCommunityModifierTimer)
}

function syncFellows({ state }: StateRef): void {
	const count = state.galaxy.homes.length
	for (let holder = 0; holder < count; holder++) {
		for (let target = 0; target < count; target++) {
			if (holder === target) continue
			const fellows = isMember({ state, empire: holder }) && isMember({ state, empire: target }) && RELATIONS.hasContact({ state, a: holder, b: target })
			if (fellows) OPINION.add({ state, holder, target, modifier: FELLOW_MEMBER })
			else if (OPINION.valueOf({ state, holder, target, modifier: FELLOW_MEMBER }) !== 0) OPINION.setRecord({ state, holder, target, modifier: FELLOW_MEMBER, value: 0 })
		}
	}
}

export const MEMBERSHIP = {
	willing,
	isMember,
	isSubject,
	homicidal,
	inContactWithMember,
	recentlyLeft,
	leaveCost,
	admit,
	found,
	depart,
	expireDepartures,
	syncFellows,
}
