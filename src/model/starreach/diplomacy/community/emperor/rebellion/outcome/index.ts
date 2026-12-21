import { EMPEROR_DEFENCE } from "@/model/starreach/diplomacy/community/emperor/defence"
import { EMPEROR } from "@/model/starreach/diplomacy/community/emperor"
import { REBELLION } from "@/model/starreach/diplomacy/community/emperor/rebellion"
import { SEDITION } from "@/model/starreach/diplomacy/community/emperor/sedition"
import type { PaxWarRef } from "@/model/starreach/diplomacy/community/emperor/rebellion/outcome/types"
import type { DissolveRef, FlaggedRef, OutcomeRef, PenaltyRef, StateRef } from "@/model/starreach/diplomacy/community/emperor/rebellion/outcome/types"
import { MEMBERSHIP } from "@/model/starreach/diplomacy/community/membership"
import { FEDERATIONS } from "@/model/starreach/diplomacy/federations"
import { FLAGS } from "@/model/starreach/flags"
import type { DomainRegistration } from "@/model/starreach/tick/registry/types"
import { STATE } from "@/model/starreach/state"
import { TABLES } from "@/model/starreach/tables"
import { WAR } from "@/model/starreach/war"
import { WAR_RECORDS } from "@/model/starreach/war/records"

const CONSTANTS = TABLES.community().constants[0]
const FORM_COUNCIL = "galacticreforms-form-council" // wg_galactic_civil_war_rebels on_accept cancel_resolution (common/war_goals/02_event_war_goals.txt:355)
const TRIAL = "seize-council-seat"
const LENIENCY = "civil_war_leniency" // emperor.150 option a (nemesis_emperor_events.txt:1674)
const PUNISHMENT = "civil_war_punishment" // emperor.150 option b (:1688)

function penalise({ state, empire, kind }: PenaltyRef): void {
	const days = { rebel: CONSTANTS.formerRebelDays, loyalist: CONSTANTS.formerLoyalistDays, emperor: CONSTANTS.formerEmperorDays }[kind]
	const value = { rebel: CONSTANTS.formerRebelWeight, loyalist: CONSTANTS.formerLoyalistWeight, emperor: CONSTANTS.formerEmperorWeight }[kind]
	state.community.weightEffects.push({ empire, value, until: state.day + days })
	state.community.revision += 1
}

function dissolve({ state, empire }: DissolveRef): number[] {
	const federation = FEDERATIONS.of({ state, empire })
	if (federation === undefined) return []
	const members = [...federation.members]
	for (const member of members) {
		const held = FEDERATIONS.of({ state, empire: member })
		if (held !== undefined) FEDERATIONS.depart({ state, federation: held, empire: member, how: "kicked" })
	}
	return members
}

function rejoin({ state, empire }: DissolveRef): void {
	if (!state.community.members.includes(empire) && !state.wars.eliminated.includes(empire)) MEMBERSHIP.admit({ state, empire })
}

function clearFlags({ state }: StateRef): void {
	for (let empire = 0; empire < state.flags.length; empire++) {
		FLAGS.clear({ state, empire, flag: REBELLION.flags.rebel })
		FLAGS.clear({ state, empire, flag: REBELLION.flags.loyalist })
	}
}

function flagged({ state, flag }: FlaggedRef): number[] {
	return state.flags.flatMap((ledger, empire) => ((ledger[flag] ?? 0) > 0 ? [empire] : []))
}

function loyalistVictory({ state, record }: OutcomeRef): void {
	const emperor = record.attacker
	for (const member of dissolve({ state, empire: record.defender })) rejoin({ state, empire: member })
	dissolve({ state, empire: emperor })
	const choice = STATE.rng({ state }).random() < 0.5 ? LENIENCY : PUNISHMENT
	EMPEROR.addAuthority({ state, amount: CONSTANTS.victoryAuthority })
	FLAGS.raise({ state, empire: emperor, flag: choice })
	for (const empire of flagged({ state, flag: REBELLION.flags.rebel })) penalise({ state, empire, kind: "rebel" })
	clearFlags({ state })
}

function rebelVictory({ state, record }: OutcomeRef): void {
	const emperor = record.attacker
	penalise({ state, empire: emperor, kind: "emperor" })
	EMPEROR.fall({ state, restore: true })
	state.community.active = state.community.active.filter((entry) => entry.id !== FORM_COUNCIL)
	for (const member of dissolve({ state, empire: record.defender })) rejoin({ state, empire: member })
	for (const member of dissolve({ state, empire: emperor })) penalise({ state, empire: member, kind: "loyalist" })
	clearFlags({ state })
}

function statusQuo({ state, record }: OutcomeRef): void {
	dissolve({ state, empire: record.attacker })
	clearFlags({ state })
}

function restoreCommunity({ state, record }: OutcomeRef): void {
	if (state.community.emperor.empire !== record.defender) return
	EMPEROR.fall({ state, restore: true })
	for (const member of record.members) if (member.side === "attackers") rejoin({ state, empire: member.empire })
}

function crusadeWon({ state, record }: OutcomeRef): void {
	rejoin({ state, empire: record.defender })
}

function settle({ state, record }: OutcomeRef): void {
	if (record.attackerGoal === "civil-war-loyalists") {
		if (record.outcome === "attackers-won") loyalistVictory({ state, record })
		else if (record.outcome === "defenders-won") rebelVictory({ state, record })
		else statusQuo({ state, record })
		return
	}
	if (record.outcome !== "attackers-won") return
	if (record.attackerGoal === "restore-the-community") restoreCommunity({ state, record })
	else if (record.attackerGoal === "imperial-crusade") crusadeWon({ state, record })
}

function month({ state }: StateRef): void {
	const { community } = state
	const fresh = state.wars.records.slice(community.warCursor)
	community.warCursor = state.wars.records.length
	for (const record of fresh) settle({ state, record })
	for (const war of state.wars.active) {
		if (war.attackerGoal !== "restore-the-community") continue
		for (const empire of community.members) if (empire !== war.attacker && WAR_RECORDS.sideOf({ war, empire }) === null) WAR.enroll({ state, war, empire, side: "defenders" })
	}
}

function paxApplies({ state, war }: PaxWarRef): boolean {
	const { members } = state.community
	if (war.attackerGoal === "declared-crisis" || war.attackerGoal === TRIAL || war.defenderGoal === TRIAL) return false // emperor.360 limit NOR using_war_goal wg_seize_council_seat for either side, wg_declared_crisis for the attacker (01_resolutions_nemesis.txt:5811-5826)
	const attackers = WAR_RECORDS.members({ war, side: "attackers" })
	const defenders = WAR_RECORDS.members({ war, side: "defenders" })
	return attackers.some((empire) => members.includes(empire)) && defenders.some((empire) => members.includes(empire))
}

function pax({ state }: StateRef): void {
	if (!state.community.paxPending) return
	state.community.paxPending = false
	for (const war of [...state.wars.active]) {
		if (!paxApplies({ state, war })) continue
		for (const empire of [...WAR_RECORDS.members({ war, side: "attackers" }), ...WAR_RECORDS.members({ war, side: "defenders" })]) if (state.community.members.includes(empire)) REBELLION.leaveWar({ state, empire, war })
	}
}

function step({ state }: StateRef): void {
	SEDITION.month({ state })
	pax({ state })
	month({ state })
	EMPEROR_DEFENCE.month({ state })
}

const registration: DomainRegistration = { modifierSources: [], aiSteps: [], monthlySteps: [step], generationSteps: [] }

export const REBELLION_OUTCOME = { registration, month, settle }
