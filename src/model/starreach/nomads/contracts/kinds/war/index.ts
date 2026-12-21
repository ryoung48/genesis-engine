import { FEDERATIONS } from "@/model/starreach/diplomacy/federations"
import { RELATIONS } from "@/model/starreach/diplomacy/relations"
import { SUBJECT_RECORDS } from "@/model/starreach/diplomacy/subjects/records"
import { NOMAD_CONTRACT_SHARED } from "@/model/starreach/nomads/contracts/shared"
import type { KindModule } from "@/model/starreach/nomads/contracts/kinds/types"
import type { WarPairParams } from "@/model/starreach/nomads/contracts/kinds/war/types"
import type { AcceptParams, ContractRef, IssueParams } from "@/model/starreach/nomads/contracts/types"
import { WAR } from "@/model/starreach/war"
import { WAR_EXHAUSTION } from "@/model/starreach/war/exhaustion"
import { WAR_RECORDS } from "@/model/starreach/war/records"

const KIND = "join-war"
const WEIGHT = 10 // events/nomads_events_1.txt:10975 random_list "Join Wars"
const EXHAUSTION_LIMIT = 0.6 // nomads_events_1.txt:10987-10996 defender_war_exhaustion < 0.6 and attacker_war_exhaustion < 0.6
const EXHAUSTION_SCALE = 100 // war/exhaustion MAX_EXHAUSTION, the model's 0..100 scale of the game's 0..1 exhaustion
const MANY_WARS = 3 // nomads_events_1.txt:10997-11003 count_war count > 1
const PACIFIST_FACTOR = 0.1 // :11005-11008
const MILITARIST_FACTOR = 3 // :11010-11013
const MEGACORP_FACTOR = 5 // :11015-11018
const WEAK_FACTOR = 1.5 // :11020-11033
const COST = 10000 // 02_contracts.txt:3092 cost
const TIME = 1800 // 02_contracts.txt:3091 @contract_time_base
const TRADE = 16750 // 02_contracts.txt:3205 contract_scaling_reward_effect TRADE (the hired guns civics are not modelled, 25000 / 5000 there)
const ALLOYS = 3350 // 02_contracts.txt:3205 RESOURCE_AMOUNT
const PACIFIST = ["peaceful", "fanatic-peaceful"] as const // is_pacifist
const MILITARIST = ["martial", "fanatic-martial"] as const // is_militarist

function ofIssuer({ state, issuer }: IssueParams) {
	return WAR_RECORDS.warsOf({ state, empire: issuer })
}

function calm({ state, issuer }: IssueParams): boolean {
	return ofIssuer({ state, issuer }).some((war) => WAR_EXHAUSTION.ofSide({ state, war, side: "attackers" }) < EXHAUSTION_LIMIT * EXHAUSTION_SCALE && WAR_EXHAUSTION.ofSide({ state, war, side: "defenders" }) < EXHAUSTION_LIMIT * EXHAUSTION_SCALE)
}

function flagId({ issuer }: Pick<IssueParams, "issuer">): string {
	return `join-war:${issuer}`
}

function flagLive({ state, issuer }: IssueParams): boolean {
	return NOMAD_CONTRACT_SHARED.flagged({ state, system: -1, flag: flagId({ issuer }) }) && ofIssuer({ state, issuer }).length > 0 // nomads.3075/3076 remove join_war_contract_active when the war ends
}

function weight({ state, issuer }: IssueParams): number {
	const wars = ofIssuer({ state, issuer })
	if (flagLive({ state, issuer }) || NOMAD_CONTRACT_SHARED.activeKind({ state, issuer, kind: KIND }) || wars.length < 1 || !calm({ state, issuer })) return 0
	let result = WEIGHT
	if (wars.length > 1) result *= MANY_WARS
	if (NOMAD_CONTRACT_SHARED.holdsEthic({ state, issuer, ids: PACIFIST })) result *= PACIFIST_FACTOR
	if (NOMAD_CONTRACT_SHARED.holdsEthic({ state, issuer, ids: MILITARIST })) result *= MILITARIST_FACTOR
	if (state.empireTypes[issuer]!.kind === "megacorp") result *= MEGACORP_FACTOR
	if (NOMAD_CONTRACT_SHARED.weakerThanNeighbor({ state, issuer })) result *= WEAK_FACTOR
	return result
}

function issue({ state, issuer }: IssueParams): boolean {
	NOMAD_CONTRACT_SHARED.open({ state, issuer, kind: KIND, system: state.galaxy.homes[issuer]!, resource: "alloys", days: TIME, body: -1 })
	state.actors.nomads.flags.push({ flag: flagId({ issuer }), system: -1, until: state.day + TIME }) // on_issue set_timed_country_flag join_war_contract_active
	return true
}

function tied({ state, a, b }: WarPairParams): boolean {
	return (
		RELATIONS.holds({ state, kind: "defensive-pact", from: a, to: b }) ||
		SUBJECT_RECORDS.overlordOf({ state, subject: a }) === b ||
		SUBJECT_RECORDS.overlordOf({ state, subject: b }) === a ||
		FEDERATIONS.of({ state, empire: a })?.members.includes(b) === true
	)
}

function allied({ state, a, b }: WarPairParams): boolean {
	return RELATIONS.holds({ state, kind: "nap", from: a, to: b }) || tied({ state, a, b })
}

function canOperate({ state, arkship, contract }: AcceptParams): boolean {
	const operator = arkship.empire
	const { issuer } = contract
	if (RELATIONS.atWar({ state, a: operator, b: issuer }) || tied({ state, a: operator, b: issuer })) return false
	if (FEDERATIONS.of({ state, empire: operator }) !== undefined || SUBJECT_RECORDS.of({ state, subject: operator }) !== undefined) return false
	for (let other = 0; other < state.galaxy.homes.length; other++) {
		if (!RELATIONS.atWar({ state, a: other, b: issuer })) continue
		if (allied({ state, a: other, b: operator }) || WAR_RECORDS.truceBetween({ state, a: other, b: operator })) return false
	}
	return true
}

function accepted({ state, arkship, contract }: AcceptParams): void {
	const operator = arkship.empire
	RELATIONS.meet({ state, a: operator, b: contract.issuer })
	for (const war of WAR_RECORDS.warsOf({ state, empire: contract.issuer })) {
		const side = WAR_RECORDS.sideOf({ war, empire: contract.issuer })!
		if (WAR_RECORDS.sideOf({ war, empire: operator }) !== null) continue
		WAR.enroll({ state, war, empire: operator, side })
		WAR_RECORDS.link({ state, war })
	}
	NOMAD_CONTRACT_SHARED.pay({ state, contract, trade: TRADE, resource: "alloys", amount: ALLOYS, size: "large" }) // on_accept add_mission_counter 1 of max 1: on_success follows
}

function issuerAborted({ state, contract }: ContractRef): boolean {
	return WAR_RECORDS.warsOf({ state, empire: contract.issuer }).length === 0 // issued_abort_trigger is_at_war = no
}

export const NOMAD_WAR: Record<string, KindModule> = {
	[KIND]: { weight, issue, canOperate, accepted, progress: () => undefined, aborted: () => false, issuerAborted, cost: COST, days: TIME, size: "large" },
}
