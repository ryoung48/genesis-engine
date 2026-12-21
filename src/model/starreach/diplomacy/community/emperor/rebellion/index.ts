import { ACTOR_ROSTER } from "@/model/starreach/actors/roster"
import type { EmpireRef, FlagRef, JoinRef, LeaderRef, PoolRef, RebelRef, RebelSide, RecruitRef, AbortRef, WarLeaveRef, SparkRef, StateRef, SubjectsRef } from "@/model/starreach/diplomacy/community/emperor/rebellion/types"
import { EMPEROR } from "@/model/starreach/diplomacy/community/emperor"
import { SEDITION } from "@/model/starreach/diplomacy/community/emperor/sedition"
import { GALACTIC_FLAGS } from "@/model/starreach/diplomacy/community/flags"
import { MEMBERSHIP } from "@/model/starreach/diplomacy/community/membership"
import { COHESION } from "@/model/starreach/diplomacy/federations/cohesion"
import { LAWS } from "@/model/starreach/diplomacy/federations/laws"
import { FEDERATIONS } from "@/model/starreach/diplomacy/federations"
import { RELATIONS } from "@/model/starreach/diplomacy/relations"
import { OPINION } from "@/model/starreach/diplomacy/relations/opinion"
import { SUBJECT_RECORDS } from "@/model/starreach/diplomacy/subjects/records"
import { FLAGS } from "@/model/starreach/flags"
import { STATE } from "@/model/starreach/state"
import { TABLES } from "@/model/starreach/tables"
import { WAR } from "@/model/starreach/war"
import { WAR_PEACE } from "@/model/starreach/war/peace"
import { WAR_RECORDS } from "@/model/starreach/war/records"

const CONSTANTS = TABLES.community().constants[0]
const FEDERATION_CONSTANTS = TABLES.federations().constants[0]
const OPINION_LEVELS = TABLES.diplomacy().constants[0]
const REBEL = "empire_rebel" // emperor.101 option a (nemesis_emperor_events.txt:1117)
const LOYALIST = "empire_loyalist" // emperor.103 option b (:1272)
const CRISIS = "declared_crisis" // has_been_declared_crisis (common/resolutions/01_resolutions_nemesis.txt:60)
const ABORT_FLAG = "abort_spark_rebellion" // emperor.101 after (nemesis_emperor_events.txt:1171-1173)
const REBEL_TYPE = "standard" // join_alliance default type (emperor.103, nemesis_emperor_events.txt:1219-1224)
const LOYALIST_TYPE = "imperial-loyalists" // emperor.106 set_federation_type = imperial_loyalists_federation
const KEPT_GOALS = ["war-in-heaven", "declared-crisis"] // rebellion_remove_from_wars (common/scripted_effects/00_scripted_effects.txt:4869)
const REBEL_BASE = 2 // emperor.103 ai_chance factor 2 (:1250)
const LOYALIST_BASE = 2 // emperor.103 option b ai_chance factor 2
const OPINION_FACTOR = 4 // emperor.103 opinion and council modifiers factor 4
const STALLED_FACTOR = 20 // emperor.103 option a: has_modifier undermining_efforts_stalled (nemesis_emperor_events.txt:1208-1213)
const NO_EMPIRE = -1

function held({ state, empire, flag }: FlagRef): boolean {
	return FLAGS.value({ state, empire, flag }) > 0
}

function pool({ state, strict }: PoolRef): number[] {
	const { community } = state
	return community.members.filter(
		(empire) =>
			empire !== community.emperor.empire &&
			ACTOR_ROSTER.kindOf({ state, empire }) === "regular" &&
			SUBJECT_RECORDS.overlordOf({ state, subject: empire }) < 0 &&
			!held({ state, empire, flag: REBEL }) &&
			!held({ state, empire, flag: LOYALIST }) &&
			(!strict || !held({ state, empire, flag: CRISIS })),
	)
}

function warRunning({ state }: StateRef): boolean {
	return state.wars.active.some((war) => war.attackerGoal === "civil-war-loyalists")
}

function sparkAllowed({ state, empire, target }: SparkRef): boolean {
	const { community } = state
	return (
		community.emperor.empire !== NO_EMPIRE &&
		target === community.emperor.empire &&
		empire !== target &&
		community.members.includes(empire) &&
		community.emperor.authority <= CONSTANTS.sparkMaxAuthority &&
		!warRunning({ state })
	)
}

function sparkAborted({ state, target }: AbortRef): boolean {
	return GALACTIC_FLAGS.has({ state, flag: ABORT_FLAG }) || state.community.emperor.empire !== target
}

function sparkInvalid({ state }: StateRef): boolean {
	return state.community.emperor.authority >= CONSTANTS.sparkInvalidAuthority
}

function leaveWar({ state, empire, war }: WarLeaveRef): void {
	const side = WAR_RECORDS.sideOf({ war, empire })
	if (side === null) return
	if (WAR_RECORDS.leaderOf({ war, side }) === empire) {
		WAR_PEACE.settle({ state, war, winner: null, how: "agreed" })
		return
	}
	war.participants = war.participants.filter((entry) => entry.empire !== empire)
	for (const other of WAR_RECORDS.members({ war, side: WAR_RECORDS.opposite(side) })) WAR_RECORDS.syncPair({ state, a: empire, b: other })
}

function leaveWars({ state, empire }: EmpireRef): void {
	for (const war of WAR_RECORDS.warsOf({ state, empire })) if (!KEPT_GOALS.includes(war.attackerGoal)) leaveWar({ state, empire, war })
}

function removeFromWars({ state, empire }: EmpireRef): void {
	leaveWars({ state, empire })
	for (const record of SUBJECT_RECORDS.ofOverlord({ state, overlord: empire })) leaveWars({ state, empire: record.subject })
}

function leaveCommunity({ state, empire }: EmpireRef): void {
	if (state.community.members.includes(empire)) MEMBERSHIP.depart({ state, empire })
}

function joinRebels({ state, empire, leader }: LeaderRef): void {
	const federation = FEDERATIONS.of({ state, empire: leader })
	if (federation === undefined) {
		const created = FEDERATIONS.create({ state, type: REBEL_TYPE, founder: leader, partner: empire })
		COHESION.add({ federation: created, amount: CONSTANTS.rebelCohesion })
		created.experience += CONSTANTS.rebelExperience
		return
	}
	if (!federation.members.includes(empire)) FEDERATIONS.join({ state, federation, empire })
}

function subjectsJoin({ state, overlord, leader }: SubjectsRef): void {
	for (const record of SUBJECT_RECORDS.ofOverlord({ state, overlord })) {
		const empire = record.subject
		if (held({ state, empire: overlord, flag: REBEL })) {
			FLAGS.raise({ state, empire, flag: REBEL })
			joinRebels({ state, empire, leader })
		}
		if (held({ state, empire: overlord, flag: LOYALIST }) || overlord === state.community.emperor.empire) FLAGS.raise({ state, empire, flag: LOYALIST })
	}
}

function join({ state, empire, leader, side }: JoinRef): void {
	FLAGS.raise({ state, empire, flag: side === "rebel" ? REBEL : LOYALIST })
	if (side === "rebel" && empire !== leader) joinRebels({ state, empire, leader })
	subjectsJoin({ state, overlord: empire, leader })
}

function choose({ state, empire }: EmpireRef): RebelSide {
	const { emperor, council } = state.community
	const opinion = OPINION.of({ state, holder: empire, target: emperor.empire })
	const rebel = REBEL_BASE * (opinion <= OPINION_LEVELS.opinionPoor ? OPINION_FACTOR : 1) * (SEDITION.isStalled({ state, empire }) ? STALLED_FACTOR : 1)
	const loyalist = LOYALIST_BASE * (council.includes(empire) ? OPINION_FACTOR : 1) * (opinion >= OPINION_LEVELS.opinionGood ? OPINION_FACTOR : 1)
	return STATE.rng({ state }).random() * (rebel + loyalist) < rebel ? "rebel" : "loyalist"
}

function loyalistFederation({ state }: StateRef): void {
	const emperor = state.community.emperor.empire
	const eligible = state.community.members.filter((empire) => empire !== emperor && held({ state, empire, flag: LOYALIST }) && !held({ state, empire, flag: CRISIS }))
	if (eligible.length === 0) return
	const first = STATE.rng({ state }).choice(eligible)
	const federation = FEDERATIONS.create({ state, type: LOYALIST_TYPE, founder: emperor, partner: first })
	for (const empire of eligible) if (FEDERATIONS.of({ state, empire }) === undefined) FEDERATIONS.join({ state, federation, empire })
	COHESION.add({ federation, amount: CONSTANTS.loyalistCohesion }) // emperor.106 add_cohesion 200 (nemesis_emperor_events.txt:1502)
	for (const law of FEDERATION_CONSTANTS.loyalistLaws) LAWS.enact({ state, federation, law }) // emperor.106 set_federation_law x10 (:1503-1512), each law's on_enact add_cohesion applies
}

function repealOneCrisis({ state }: StateRef): void {
	const flagged = state.flags.flatMap((ledger, empire) => ((ledger[CRISIS] ?? 0) > 0 ? [empire] : []))
	if (flagged.length === 0) return
	state.community.declarations.push({ target: STATE.rng({ state }).choice(flagged), kind: "repeal" })
}

function declare({ state, rebel }: RebelRef): void {
	const { community } = state
	const emperor = community.emperor.empire
	removeFromWars({ state, empire: emperor })
	repealOneCrisis({ state })
	loyalistFederation({ state })
	EMPEROR.addAuthority({ state, amount: CONSTANTS.disruptionAuthority })
	RELATIONS.meet({ state, a: emperor, b: rebel })
	WAR.apply({ state, command: { kind: "declare-war", empire: emperor, target: rebel, goal: "civil-war-loyalists" } })
	const war = WAR_RECORDS.between({ state, a: emperor, b: rebel })[0]
	if (war === undefined) return
	for (let empire = 0; empire < state.galaxy.homes.length; empire++) {
		if (empire === emperor || empire === rebel || WAR_RECORDS.sideOf({ war, empire }) !== null || state.wars.eliminated.includes(empire)) continue
		if (held({ state, empire, flag: LOYALIST })) WAR.enroll({ state, war, empire, side: "attackers" })
		else if (held({ state, empire, flag: REBEL })) WAR.enroll({ state, war, empire, side: "defenders" })
	}
}

function tally({ state, rebel }: RebelRef): void {
	const { community } = state
	subjectsJoin({ state, overlord: community.emperor.empire, leader: rebel })
	if (FEDERATIONS.of({ state, empire: rebel }) === undefined) leaveCommunity({ state, empire: rebel })
	else for (const empire of [...community.members]) if (held({ state, empire, flag: REBEL })) leaveCommunity({ state, empire })
	declare({ state, rebel })
}

function recruit({ state, leader, strict }: RecruitRef): void {
	let careful = strict
	for (;;) {
		if (pool({ state, strict: careful }).length === 0) {
			tally({ state, rebel: leader })
			return
		}
		const candidates = pool({ state, strict: true })
		if (candidates.length === 0) return
		const empire = STATE.rng({ state }).choice(candidates)
		removeFromWars({ state, empire })
		const side = choose({ state, empire })
		join({ state, empire, leader, side })
		careful = side === "loyalist"
	}
}

function spark({ state, rebel }: RebelRef): void {
	removeFromWars({ state, empire: rebel })
	join({ state, empire: rebel, leader: rebel, side: "rebel" })
	GALACTIC_FLAGS.set({ state, flag: ABORT_FLAG, days: CONSTANTS.sparkAbortDays })
	recruit({ state, leader: rebel, strict: false })
}

export const REBELLION = { flags: { rebel: REBEL, loyalist: LOYALIST, crisis: CRISIS }, sparkAllowed, sparkAborted, sparkInvalid, spark, held, removeFromWars, leaveWar, leaveCommunity }
