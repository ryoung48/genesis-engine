import { RELATIONS } from "@/model/starreach/diplomacy/relations"
import { OPINION } from "@/model/starreach/diplomacy/relations/opinion"
import { SUBJECTS } from "@/model/starreach/diplomacy/subjects"
import { SUBJECT_RECORDS } from "@/model/starreach/diplomacy/subjects/records"
import type { ModifierKey, ModifierQuery, ModifierSet } from "@/model/starreach/modifiers/types"
import { SHROUD_OBJECTIVES } from "@/model/starreach/shroud/objectives"
import { TABLES } from "@/model/starreach/tables"
import type { DomainRegistration, StepParams } from "@/model/starreach/tick/registry/types"
import { CASUS_BELLI } from "@/model/starreach/war/casus-belli"
import { WAR_DEFEAT } from "@/model/starreach/war/defeat"
import { WAR_EXHAUSTION } from "@/model/starreach/war/exhaustion"
import { WAR_GOALS } from "@/model/starreach/war/goals"
import { WAR_OCCUPATION } from "@/model/starreach/war/occupation"
import { WAR_PEACE } from "@/model/starreach/war/peace"
import { WAR_RECORDS } from "@/model/starreach/war/records"
import type { DayParams, DeclareParams, EnrolledRef, EnrollSubjectsRef, OfferParams, OffensiveParams, War, WarParams, WarResult } from "@/model/starreach/war/types"

const HUMILIATED = TABLES.war().humiliatedModifiers
const DECLARED_WAR_OPINION = "declared-war"

function enrolled({ war, empire }: EnrolledRef): boolean {
	return war.participants.some((entry) => entry.empire === empire)
}

function enrollWithSubjects({ state, war, empire, side }: EnrollSubjectsRef): void {
	if (enrolled({ war, empire }) || state.wars.eliminated.includes(empire)) return
	WAR_RECORDS.enroll({ state, war, empire, side })
	const offensive = side === "attackers"
	for (const record of SUBJECT_RECORDS.ofOverlord({ state, overlord: empire })) {
		if (SUBJECTS.joinsOverlordWar({ state, subject: record.subject, offensive }) && !enrolled({ war, empire: record.subject })) {
			enrollWithSubjects({ state, war, empire: record.subject, side })
		}
	}
}

function declare({ state, command }: DeclareParams): void {
	const war: War = {
		id: state.wars.nextId,
		attacker: command.empire,
		defender: command.target,
		casusBelli: WAR_GOALS.row({ goal: command.goal }).casusBelli,
		attackerGoal: command.goal,
		defenderGoal: WAR_GOALS.defenderGoal({ goal: command.goal }),
		start: state.day,
		participants: [],
		battles: [],
		samples: [],
	}
	state.wars.nextId += 1
	enrollWithSubjects({ state, war, empire: command.empire, side: "attackers" })
	enrollWithSubjects({ state, war, empire: command.target, side: "defenders" })
	for (const ally of RELATIONS.callToArms({ state, attacker: command.empire, defender: command.target })) {
		if (!SUBJECT_RECORDS.of({ state, subject: ally }) || SUBJECT_RECORDS.overlordOf({ state, subject: ally }) !== command.empire) {
			enrollWithSubjects({ state, war, empire: ally, side: "defenders" })
		}
	}
	state.wars.active.push(war)
	SHROUD_OBJECTIVES.count({ state, empire: command.empire, objective: "declare-war", amount: 1 })
	WAR_RECORDS.link({ state, war })
	OPINION.add({ state, holder: command.target, target: command.empire, modifier: DECLARED_WAR_OPINION })
}

function pairWar({ state, command }: OfferParams): War | undefined {
	return WAR_RECORDS.between({ state, a: command.empire, b: command.target })[0]
}

function validate({ state, command }: WarParams): WarResult {
	if (command.kind === "declare-war") {
		const rejection = CASUS_BELLI.validate({ state, attacker: command.empire, defender: command.target, goal: command.goal })
		return rejection === null ? { accepted: true } : { accepted: false, reason: rejection }
	}
	const war = pairWar({ state, command })
	if (war === undefined) return { accepted: false, reason: "not-at-war" }
	const verdict = WAR_PEACE.evaluate({ state, war, empire: command.empire, terms: command.terms })
	return verdict.accepted ? { accepted: true } : verdict
}

function apply({ state, command }: WarParams): void {
	if (command.kind === "declare-war") {
		declare({ state, command })
		return
	}
	const war = pairWar({ state, command })!
	WAR_PEACE.offer({ state, war, empire: command.empire, terms: command.terms })
}

function offensiveRule({ state, attacker, defender }: OffensiveParams): boolean {
	return state.wars.active.some((war) => WAR_RECORDS.sideOf({ war, empire: attacker }) === "attackers" && WAR_RECORDS.sideOf({ war, empire: defender }) === "defenders")
}

function recordLosses({ state, destroyed }: DayParams): void {
	for (const loss of destroyed) {
		for (const war of WAR_RECORDS.warsOf({ state, empire: loss.empire })) {
			const side = WAR_RECORDS.sideOf({ war, empire: loss.empire })!
			WAR_EXHAUSTION.shipLost({ state, war, empire: loss.empire, navalSize: loss.navalSize })
			let battle = war.battles.find((entry) => entry.day === state.day && entry.system === loss.system)
			if (battle === undefined) {
				battle = { day: state.day, system: loss.system, attackersLost: 0, defendersLost: 0 }
				war.battles.push(battle)
			}
			if (side === "attackers") battle.attackersLost += 1
			else battle.defendersLost += 1
		}
	}
}

function day({ state, destroyed }: DayParams): void {
	if (state.wars.active.length === 0) return
	recordLosses({ state, destroyed })
	WAR_OCCUPATION.day({ state })
}

function month({ state }: StepParams): void {
	state.wars.truces = state.wars.truces.filter((truce) => truce.until > state.day)
	state.wars.humiliations = state.wars.humiliations.filter((entry) => entry.until > state.day)
	WAR_DEFEAT.month({ state })
	for (const war of state.wars.active) WAR_EXHAUSTION.month({ state, war })
	WAR_PEACE.forced({ state })
}

function modifierSource({ state, scope }: ModifierQuery): ModifierSet {
	if (scope.kind !== "empire" || !state.wars.humiliations.some((entry) => entry.empire === scope.empire)) return {}
	const set: ModifierSet = {}
	for (const { key, value } of HUMILIATED) set[key as ModifierKey] = (set[key as ModifierKey] ?? 0) + value
	return set
}

const registration: DomainRegistration = {
	modifierSources: [{ label: "War", source: modifierSource }],
	aiSteps: [],
	monthlySteps: [month],
	generationSteps: [],
}

export const WAR = { registration, validate, apply, offensiveRule, day, modifierSource, enroll: enrollWithSubjects } // M43c enroll: infernals.1041 join_war
