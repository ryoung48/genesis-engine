import { EMPEROR } from "@/model/starreach/diplomacy/community/emperor"
import type { StateRef, WarRef } from "@/model/starreach/diplomacy/community/emperor/defence/types"
import { OPINION } from "@/model/starreach/diplomacy/relations/opinion"
import { STATE } from "@/model/starreach/state"
import { TABLES } from "@/model/starreach/tables"
import { WAR } from "@/model/starreach/war"
import { WAR_RECORDS } from "@/model/starreach/war/records"

const CONSTANTS = TABLES.community().constants[0]
const LEVELS = TABLES.diplomacy().constants[0]
const BASE = 2 // emperor.371 ai_chance factor 2 (events/nemesis_emperor_events.txt:2128-2141)
const OPINION_FACTOR = 6 // emperor.371 opinion modifiers factor 6

function needsDefender({ state, war }: WarRef): boolean {
	const { community } = state
	const emperor = community.emperor.empire
	return (
		emperor !== -1 &&
		!community.members.includes(war.attacker) &&
		community.members.includes(war.defender) &&
		WAR_RECORDS.sideOf({ war, empire: emperor }) === null
	)
}

function bystanders({ state, war }: WarRef): number[] {
	const emperor = state.community.emperor.empire
	return state.community.members.filter((empire) => empire !== emperor && empire !== war.defender && WAR_RECORDS.sideOf({ war, empire }) !== "attackers")
}

function defend({ state, war }: WarRef): void {
	const emperor = state.community.emperor.empire
	EMPEROR.addAuthority({ state, amount: CONSTANTS.defendAuthority })
	OPINION.add({ state, holder: war.defender, target: emperor, modifier: "emperor-support-us" })
	WAR.enroll({ state, war, empire: emperor, side: "defenders" })
	for (const empire of bystanders({ state, war })) OPINION.add({ state, holder: empire, target: emperor, modifier: "emperor-supported-member" })
}

function abandon({ state, war }: WarRef): void {
	const emperor = state.community.emperor.empire
	EMPEROR.addAuthority({ state, amount: CONSTANTS.abandonAuthority })
	OPINION.add({ state, holder: war.defender, target: emperor, modifier: "emperor-abandoned-us" })
	for (const empire of bystanders({ state, war })) OPINION.add({ state, holder: empire, target: emperor, modifier: "emperor-abandoned-member" })
}

function ask({ state, war }: WarRef): void {
	const opinion = OPINION.of({ state, holder: state.community.emperor.empire, target: war.defender })
	const defendWeight = BASE * (opinion >= LEVELS.opinionGood ? OPINION_FACTOR : 1)
	const abandonWeight = BASE * (opinion <= LEVELS.opinionPoor ? OPINION_FACTOR : 1)
	if (STATE.rng({ state }).random() * (defendWeight + abandonWeight) < defendWeight) defend({ state, war })
	else abandon({ state, war })
}

function month({ state }: StateRef): void {
	const { community } = state
	const first = community.warsSeen
	community.warsSeen = state.wars.nextId
	for (const war of state.wars.active) if (war.id >= first && needsDefender({ state, war })) ask({ state, war })
}

export const EMPEROR_DEFENCE = { month }
