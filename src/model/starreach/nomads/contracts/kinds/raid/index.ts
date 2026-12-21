import { DEVASTATION } from "@/model/starreach/armies/devastation"
import { COMMUNITY_SCOPES } from "@/model/starreach/diplomacy/community/scopes"
import { FEDERATIONS } from "@/model/starreach/diplomacy/federations"
import { RELATIONS } from "@/model/starreach/diplomacy/relations"
import { SUBJECT_RECORDS } from "@/model/starreach/diplomacy/subjects/records"
import { NOMAD_CONTRACT_SHARED } from "@/model/starreach/nomads/contracts/shared"
import type { KindModule } from "@/model/starreach/nomads/contracts/kinds/types"
import type { BodyParams, BombardedParams, PairParams, TargetParams } from "@/model/starreach/nomads/contracts/kinds/raid/types"
import type { AcceptParams, ContractRef, IssueParams } from "@/model/starreach/nomads/contracts/types"
import { STATE } from "@/model/starreach/state"
import { WAR } from "@/model/starreach/war"
import { WAR_PEACE } from "@/model/starreach/war/peace"
import { WAR_RECORDS } from "@/model/starreach/war/records"
import { TABLES } from "@/model/starreach/tables"

const C = TABLES.nomads().constants[0]
const KIND = "raid"
const WEIGHT = 5 // events/nomads_events_1.txt:10554 random_list "Raid Planet"
const PACIFIST_FACTOR = 0.1 // :10566-10569
const MILITARIST_FACTOR = 3 // :10572-10575
const FANATIC_FACTOR = 1.5 // :10576-10579
const WEAK_FACTOR = 1.5 // :10582-10595
const ENMITY_FACTOR = 2 // :10597-10601 tr_enmity_adopt
const COST = 5000 // 02_contracts.txt:1068 contract_raid_planet_small cost
const COUNTER_MAX = 30 // :1076 contract_progress_counter max
const TRADE = 8250 // :1228 contract_scaling_reward_effect TRADE
const ALLOYS = 1650 // :1228 RESOURCE_AMOUNT
const PACIFIST = ["peaceful", "fanatic-peaceful"] as const
const MILITARIST = ["martial", "fanatic-martial"] as const
const FANATIC_MILITARIST = ["fanatic-martial"] as const
const SELECTIVE_STANCE = "orbital-bombardment-selective" // 02_contracts.txt:1117 has_policy_flag orbital_bombardment_selective
const STANCE_GROUP = "orbital-bombardment"
const ENMITY_TREE = "enmity"
const TIES = ["nap", "defensive-pact"] as const

function nomadic({ state, empire }: { state: TargetParams["state"]; empire: number }): boolean {
	return state.governments[empire]?.nomadic === true
}

function colonyBodies({ state, empire }: { state: TargetParams["state"]; empire: number }): number[] {
	return state.colonies.filter((colony) => colony.empire === empire && colony.occupier < 0).map((colony) => colony.body)
}

function rivalTargets({ state, issuer }: TargetParams): number[] {
	return RELATIONS.rivalsOf({ state, empire: issuer }).filter((rival) => state.governments[rival]?.nomadic !== true && colonyBodies({ state, empire: rival }).length > 0 && !state.wars.eliminated.includes(rival)) // random_rival_country is_country_type = default, then a random owned planet (:10624-10640)
}

function weight({ state, issuer }: IssueParams): number {
	if (NOMAD_CONTRACT_SHARED.activeKind({ state, issuer, kind: KIND })) return 0 // raid_planet_contract_active
	if (RELATIONS.rivalsOf({ state, empire: issuer }).length < 1 && WAR_RECORDS.warsOf({ state, empire: issuer }).length < 1) return 0 // :10560-10565
	let result = WEIGHT
	if (NOMAD_CONTRACT_SHARED.holdsEthic({ state, issuer, ids: PACIFIST })) result *= PACIFIST_FACTOR
	if (NOMAD_CONTRACT_SHARED.holdsEthic({ state, issuer, ids: MILITARIST })) result *= MILITARIST_FACTOR
	if (NOMAD_CONTRACT_SHARED.holdsEthic({ state, issuer, ids: FANATIC_MILITARIST })) result *= FANATIC_FACTOR
	if (NOMAD_CONTRACT_SHARED.weakerThanNeighbor({ state, issuer })) result *= WEAK_FACTOR
	if (state.traditions[issuer]?.trees.includes(ENMITY_TREE)) result *= ENMITY_FACTOR
	return result
}

function issue({ state, issuer }: IssueParams): boolean {
	const targets = rivalTargets({ state, issuer }) // the war case never runs: its limit count_war count < 0 cannot hold (:10608-10611)
	if (targets.length === 0) return false
	const rng = STATE.rng({ state })
	const target = rng.choice(targets)
	const body = rng.choice(colonyBodies({ state, empire: target }))
	NOMAD_CONTRACT_SHARED.open({ state, issuer, kind: KIND, system: state.worlds.bodies.system[body]!, resource: "alloys", days: C.contractTimeBase, body })
	return true
}

function targetOf({ contract }: Pick<ContractRef, "contract">): number {
	return contract.targets[0] ?? -1
}

function tied({ state, a, b }: PairParams): boolean {
	return TIES.some((kind) => RELATIONS.holds({ state, kind, from: a, to: b })) || SUBJECT_RECORDS.overlordOf({ state, subject: a }) === b || SUBJECT_RECORDS.overlordOf({ state, subject: b }) === a || FEDERATIONS.of({ state, empire: a })?.members.includes(b) === true
}

function holder({ state, body }: BodyParams): number {
	return state.colonies.find((colony) => colony.body === body && colony.occupier < 0)?.empire ?? -1
}

function canOperate({ state, arkship, contract }: AcceptParams): boolean {
	const operator = arkship.empire
	const target = holder({ state, body: contract.body })
	if (target < 0 || target === operator || RELATIONS.atWar({ state, a: operator, b: target })) return false // possible_operator: the owner has a colony; potential_operator: not at war already
	if (state.policies[operator]?.held[STANCE_GROUP] === SELECTIVE_STANCE) return false // :1117-1123 requires_bombardment_stance_no
	if (tied({ state, a: operator, b: target }) || WAR_RECORDS.truceBetween({ state, a: operator, b: target })) return false // :1133-1156 no_war_against_ally, no_war_against_truce
	return COMMUNITY_SCOPES.relation({ state, subject: target, other: operator }).power.fleet < NOMAD_CONTRACT_SHARED.SUPERIOR // ai_weight factor 0 when the target's fleet power is superior or overwhelming (:1160-1176)
}

function accepted({ state, arkship, contract }: AcceptParams): void {
	const operator = arkship.empire
	const target = holder({ state, body: contract.body })
	contract.targets = [target] // on_accept saves raid_target and flags it
	RELATIONS.meet({ state, a: operator, b: target })
	WAR.apply({ state, command: { kind: "declare-war", empire: operator, target, goal: "raid-contract" } }) // on_accept declare_war attacker_war_goal = wg_raid_contract
}

function stopped({ state, contract }: ContractRef): void {
	const operator = NOMAD_CONTRACT_SHARED.operatorOf({ state, contract })
	for (const war of [...state.wars.active]) if (war.attacker === operator && war.attackerGoal === "raid-contract") WAR_PEACE.settle({ state, war, winner: null, how: "agreed" }) // on_stop: every war using wg_raid_contract owned by root ends (end_war_effect)
	state.actors.nomads.raidTracks = state.actors.nomads.raidTracks.filter((track) => track.contract !== contract.id) // clear_variable bombatrack / bomba on the target's planets
}

function finish({ state, contract }: ContractRef): void {
	stopped({ state, contract })
	NOMAD_CONTRACT_SHARED.pay({ state, contract, trade: TRADE, resource: "alloys", amount: ALLOYS, size: "large" }) // on_success without the hired-guns civics (not modelled): 8250 trade + 1650 alloys, @opinion_contract_large influence, trust 15, opinion 150, nomads.3002
}

function bombarded({ state, colony, bomber }: BombardedParams): void {
	const planet = state.colonies[colony]!
	const { nomads } = state.actors
	for (const contract of nomads.contracts.filter((entry) => entry.kind === KIND && entry.carrier >= 0 && NOMAD_CONTRACT_SHARED.operatorOf({ state, contract: entry }) === bomber && targetOf({ contract: entry }) === planet.empire)) {
		const devastation = DEVASTATION.of({ state, colony })
		let track = nomads.raidTracks.find((entry) => entry.contract === contract.id && entry.colony === colony)
		if (track === undefined) {
			track = { contract: contract.id, colony, mark: devastation }
			nomads.raidTracks.push(track) // nomads.3015: bombatrack is set to the devastation on the first hit
		}
		if (devastation - track.mark < 1) continue
		track.mark += 1
		contract.progress += 1
		if (contract.progress >= COUNTER_MAX) finish({ state, contract })
	}
}

function aborted({ state, contract }: ContractRef): boolean {
	const operator = NOMAD_CONTRACT_SHARED.operatorOf({ state, contract })
	return !RELATIONS.atWar({ state, a: operator, b: targetOf({ contract }) }) // abort_trigger: the planet owner is no longer at war with the operator
}

function issuerAborted({ state, contract }: ContractRef): boolean {
	return nomadic({ state, empire: contract.issuer }) // issued_abort_trigger is_nomadic = yes
}

export const NOMAD_RAID: Record<string, KindModule> = {
	[KIND]: { weight, issue, canOperate, accepted, progress: () => undefined, aborted, issuerAborted, stopped, cost: COST, days: C.contractTimeBase, size: "large" },
}

export const NOMAD_RAID_HOOK = { bombarded }
