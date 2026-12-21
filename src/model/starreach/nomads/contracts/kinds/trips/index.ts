import { RELATIONS } from "@/model/starreach/diplomacy/relations"
import { OPINION } from "@/model/starreach/diplomacy/relations/opinion"
import { TRUST } from "@/model/starreach/diplomacy/relations/trust"
import { ACTOR_ROSTER } from "@/model/starreach/actors/roster"
import { NOMAD_CONTRACT_SHARED } from "@/model/starreach/nomads/contracts/shared"
import type { KindModule, ProgressParams } from "@/model/starreach/nomads/contracts/kinds/types"
import type { PartnerQuery } from "@/model/starreach/nomads/contracts/kinds/trips/types"
import type { ContractRef, IssueParams } from "@/model/starreach/nomads/contracts/types"
import { STATE } from "@/model/starreach/state"
import { TABLES } from "@/model/starreach/tables"

const C = TABLES.nomads().constants[0]
const ISSUE_COST = 500 // 02_contracts.txt:1489 contract_diplomatic_support cost
const WEIGHT = 10 // nomads_events_1.txt:10676
const XENOPHILE_FACTOR = 4 // nomads_events_1.txt:10681 is_xenophile or tr_diplomacy_adopt
const XENOPHOBE_FACTOR = 0.25 // nomads_events_1.txt:10688
const XENOPHILE_ETHICS = ["open", "fanatic-open"] as const
const XENOPHOBE_ETHICS = ["insular", "fanatic-insular"] as const
const DIPLOMACY_TREE = "diplomacy" // tr_diplomacy_adopt
const TRADE = 1750 // 02_contracts.txt:1657 contract_scaling_reward_effect TRADE
const UNITY = 350 // RESOURCE_AMOUNT
const OUTCOMES = [{ weight: 1, modifier: "diplomacy-contract-small", trust: 5 }, { weight: 3, modifier: "diplomacy-contract", trust: 10 }, { weight: 1, modifier: "diplomacy-contract-large", trust: 15 }] as const // nomads_events_1.txt:11818-11850 random_list 1/3/1
const PICKUP = 0
const DROPOFF = 1

function partners({ state, issuer }: PartnerQuery): number[] {
	const found: number[] = []
	for (let empire = 0; empire < state.galaxy.homes.length; empire++) {
		if (empire === issuer || ACTOR_ROSTER.kindOf({ state, empire }) !== "regular" || state.wars.eliminated.includes(empire)) continue
		if (!RELATIONS.hasContact({ state, a: issuer, b: empire }) || RELATIONS.atWar({ state, a: issuer, b: empire }) || RELATIONS.rivalsOf({ state, empire: issuer }).includes(empire) || RELATIONS.genocidal({ state, empire })) continue
		found.push(empire)
	}
	return found
}

function weight({ state, issuer }: IssueParams): number {
	if (NOMAD_CONTRACT_SHARED.activeKind({ state, issuer, kind: "diplomatic-support" }) || partners({ state, issuer }).length === 0) return 0
	let result = WEIGHT
	if (NOMAD_CONTRACT_SHARED.holdsEthic({ state, issuer, ids: XENOPHILE_ETHICS }) || state.traditions[issuer]?.trees.includes(DIPLOMACY_TREE)) result *= XENOPHILE_FACTOR
	if (NOMAD_CONTRACT_SHARED.holdsEthic({ state, issuer, ids: XENOPHOBE_ETHICS })) result *= XENOPHOBE_FACTOR
	return result
}

function issue({ state, issuer }: IssueParams): boolean {
	const found = partners({ state, issuer })
	if (found.length === 0) return false
	const partner = STATE.rng({ state }).choice(found)
	const contract = NOMAD_CONTRACT_SHARED.open({ state, issuer, kind: "diplomatic-support", system: state.galaxy.homes[partner]!, resource: "unity", days: C.contractTimeBase, body: -1 })
	contract.targets = [partner]
	return true
}

function progress({ state, contract }: ProgressParams): void {
	if (contract.stage === PICKUP) {
		contract.stage = DROPOFF
		contract.system = state.galaxy.homes[contract.issuer]!
		return
	}
	const partner = contract.targets[0]!
	const total = OUTCOMES.reduce((sum, row) => sum + row.weight, 0)
	let roll = STATE.rng({ state }).random() * total
	const outcome = OUTCOMES.find((row) => (roll -= row.weight) < 0) ?? OUTCOMES[0]
	OPINION.add({ state, holder: contract.issuer, target: partner, modifier: outcome.modifier })
	TRUST.add({ state, holder: contract.issuer, target: partner, amount: outcome.trust })
	OPINION.add({ state, holder: partner, target: contract.issuer, modifier: "diplomacy-contract" })
	NOMAD_CONTRACT_SHARED.pay({ state, contract, trade: TRADE, resource: "unity", amount: UNITY, size: "small" })
}

function aborted({ state, contract }: ContractRef): boolean {
	const partner = contract.targets[0]!
	return state.wars.eliminated.includes(partner) || RELATIONS.atWar({ state, a: contract.issuer, b: partner }) || !RELATIONS.hasContact({ state, a: contract.issuer, b: partner })
}

export const NOMAD_TRIPS: Record<string, KindModule> = {
	"diplomatic-support": { weight, issue, canOperate: () => true, accepted: () => undefined, progress, aborted, cost: ISSUE_COST, days: C.contractTimeBase, size: "small", issuerAborted: () => false },
}
