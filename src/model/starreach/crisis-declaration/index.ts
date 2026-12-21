import { ACTOR_ROSTER } from "@/model/starreach/actors/roster"
import { COMMANDS } from "@/model/starreach/commands"
import type { DeclarationRef, LeaderRef, LeaveRef } from "@/model/starreach/crisis-declaration/types"
import { GALACTIC } from "@/model/starreach/diplomacy/community/galactic"
import { MEMBERSHIP } from "@/model/starreach/diplomacy/community/membership"
import { FEDERATIONS } from "@/model/starreach/diplomacy/federations"
import { RELATIONS } from "@/model/starreach/diplomacy/relations"
import { SUBJECT_RECORDS } from "@/model/starreach/diplomacy/subjects/records"
import { FLAGS } from "@/model/starreach/flags"
import { STATE } from "@/model/starreach/state"
import { WAR } from "@/model/starreach/war"
import { WAR_PEACE } from "@/model/starreach/war/peace"
import { WAR_RECORDS } from "@/model/starreach/war/records"
import type { StateRef } from "@/model/starreach/diplomacy/community/types"
import type { DomainRegistration } from "@/model/starreach/tick/registry/types"

const DECLARED_FLAG = "declared_crisis" // common/resolutions/01_resolutions_nemesis.txt:60 (also read by community/targets)
const RANK_WEIGHTS = [10000, 1000, 100] // 01_resolutions_nemesis.txt:104-122 galactic_community_rank = 1, 2, 3
const COUNCIL_WEIGHT = 10 // 01_resolutions_nemesis.txt:123-129
const BASE_WEIGHT = 1 // 01_resolutions_nemesis.txt:102
const NO_EMPIRE = -1

function leave({ state, empire }: LeaveRef): void {
	if (state.community.members.includes(empire)) MEMBERSHIP.depart({ state, empire })
}

function weightOf({ state, empire }: LeaveRef): number {
	const rank = GALACTIC.rank({ state, empire })
	return BASE_WEIGHT + (RANK_WEIGHTS[rank - 1] ?? 0) + (state.community.council.includes(empire) ? COUNCIL_WEIGHT : 0)
}

function leaderOf({ state, candidates }: LeaderRef): number {
	if (candidates.length === 0) return NO_EMPIRE
	const weights = candidates.map((empire) => weightOf({ state, empire }))
	let roll = STATE.rng({ state }).random() * weights.reduce((sum, weight) => sum + weight, 0)
	for (let index = 0; index < candidates.length; index++) {
		roll -= weights[index]!
		if (roll < 0) return candidates[index]!
	}
	return candidates[candidates.length - 1]!
}

function declare({ state, target }: DeclarationRef): void {
	const subjects = SUBJECT_RECORDS.ofOverlord({ state, overlord: target }).map((entry) => entry.subject)
	leave({ state, empire: target })
	for (const subject of subjects) leave({ state, empire: subject })
	FLAGS.raise({ state, empire: target, flag: DECLARED_FLAG })
	const bound = new Set([target, ...subjects])
	const federated = FEDERATIONS.of({ state, empire: target })
	const { custodian } = state.community
	const custodianHeld = custodian.empire !== NO_EMPIRE && !bound.has(custodian.empire) && state.community.members.includes(custodian.empire)
	if (custodianHeld && federated !== undefined && FEDERATIONS.of({ state, empire: custodian.empire }) === federated) FEDERATIONS.depart({ state, federation: federated, empire: target, how: "kicked" })
	const members = state.community.members.filter((empire) => !bound.has(empire) && ACTOR_ROSTER.kindOf({ state, empire }) === "regular" && SUBJECT_RECORDS.overlordOf({ state, subject: empire }) < 0 && !state.wars.eliminated.includes(empire))
	const leader = custodianHeld ? custodian.empire : leaderOf({ state, candidates: members.filter((empire) => federated === undefined || FEDERATIONS.of({ state, empire }) !== federated) })
	if (leader === NO_EMPIRE) return
	RELATIONS.meet({ state, a: leader, b: target })
	COMMANDS.apply({ state, command: { kind: "declare-war", empire: leader, target, goal: "declared-crisis" } })
	const war = WAR_RECORDS.between({ state, a: leader, b: target })[0]
	if (war === undefined) return
	for (const empire of members) if (empire !== leader && WAR_RECORDS.sideOf({ war, empire }) === null) WAR.enroll({ state, war, empire, side: "attackers" })
}

function repeal({ state, target }: DeclarationRef): void {
	delete FLAGS.of({ state, empire: target })[DECLARED_FLAG]
	for (const war of state.wars.active.filter((entry) => entry.attackerGoal === "declared-crisis" && entry.defender === target)) WAR_PEACE.settle({ state, war, winner: null, how: "agreed" })
}

function crusade({ state, target }: DeclarationRef): void {
	const emperor = state.community.emperor.empire
	if (emperor === NO_EMPIRE || target === emperor) return
	RELATIONS.meet({ state, a: emperor, b: target })
	COMMANDS.apply({ state, command: { kind: "declare-war", empire: emperor, target, goal: "imperial-crusade" } })
	const war = WAR_RECORDS.between({ state, a: emperor, b: target })[0]
	if (war === undefined) return
	const bound = new Set([target, ...SUBJECT_RECORDS.ofOverlord({ state, overlord: target }).map((entry) => entry.subject)])
	const federated = FEDERATIONS.of({ state, empire: target })
	for (const empire of state.community.members) {
		const held = bound.has(empire) || (federated !== undefined && FEDERATIONS.of({ state, empire }) === federated)
		if (!held && empire !== emperor && ACTOR_ROSTER.kindOf({ state, empire }) === "regular" && WAR_RECORDS.sideOf({ war, empire }) === null) WAR.enroll({ state, war, empire, side: "attackers" })
	}
}

function month({ state }: StateRef): void {
	const queue = state.community.declarations
	if (queue.length === 0) return
	state.community.declarations = []
	for (const entry of queue) {
		if (entry.kind === "declare") declare({ state, target: entry.target })
		else if (entry.kind === "crusade") crusade({ state, target: entry.target })
		else repeal({ state, target: entry.target })
	}
}

const registration: DomainRegistration = { modifierSources: [], aiSteps: [], monthlySteps: [month], generationSteps: [] }

export const CRISIS_DECLARATION = { registration, month }
