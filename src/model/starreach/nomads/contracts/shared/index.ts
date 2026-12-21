import { ACTOR_ROSTER } from "@/model/starreach/actors/roster"
import { COMMUNITY_SCOPES } from "@/model/starreach/diplomacy/community/scopes"
import { RELATIONS } from "@/model/starreach/diplomacy/relations"
import { OPINION } from "@/model/starreach/diplomacy/relations/opinion"
import { TRUST } from "@/model/starreach/diplomacy/relations/trust"
import { MODIFIERS } from "@/model/starreach/modifiers"
import { STATE } from "@/model/starreach/state"
import type { BumpParams, CarrierParams, CarrierResult, FlagParams, IncomeParams, IssuerParams, KindParams, OperatorParams, PayParams, WeightedParams } from "@/model/starreach/nomads/contracts/shared/types"
import type { EthicParams, OpenParams } from "@/model/starreach/nomads/contracts/kinds/types"
import type { Contract } from "@/model/starreach/nomads/types"
import type { BonusParams } from "@/model/starreach/nomads/contracts/types"

const BONUS_PER_COMPLETED = 0.1 // common/script_values/08_script_values_nomads.txt:955 divide = 10
const BONUS_MAX = 50 // 08_script_values_nomads.txt:958
const PENALIZED_MULT = 0.75 // 08_script_values_nomads.txt:968 mult 0.75, 25% reduction for downtime taken during the contract
const PENALIZED_MAX = 25 // :969
const PENALIZED_MIN = 0.75 // :970
const SUPERIOR = 3 // relative_power value >= superior, the community/scopes level scale (4 overwhelming, 3 superior)
const NEIGHBOR_DISTANCE = 1
const REWARD_INFLUENCE: Record<PayParams["size"], number> = { small: 50, regular: 100, large: 150 } // @opinion_contract_small/regular/large, common/scripted_variables/10_scripted_variables_nomads.txt:478-480
const REWARD_TRUST: Record<PayParams["size"], number> = { small: 5, regular: 10, large: 15 } // 02_contracts.txt on_success add_trust amount: 5 (small), 10 (regular, :349), 15 (large, :1246)
const OPINION_ID: Record<PayParams["size"], "completed-contract-small" | "completed-contract-regular" | "completed-contract-large"> = { small: "completed-contract-small", regular: "completed-contract-regular", large: "completed-contract-large" }

function rawBonus({ state, empire }: BonusParams): number {
	const completed = state.actors.nomads.completed[empire] ?? 0
	const value = MODIFIERS.of({ state, scope: { kind: "empire", empire } })["contract-value"] ?? 0
	return (1 + completed * BONUS_PER_COMPLETED) * (1 + value)
}

function bonus({ state, empire }: BonusParams): number {
	return Math.max(1, Math.min(BONUS_MAX, rawBonus({ state, empire })))
}

function penalizedBonus({ state, empire }: BonusParams): number {
	return Math.max(PENALIZED_MIN, Math.min(PENALIZED_MAX, rawBonus({ state, empire }) * PENALIZED_MULT))
}

function bump({ state, kind, key }: BumpParams): void {
	const row = state.actors.nomads.stats.contractsByKind[kind] ?? { issued: 0, done: 0, lapsed: 0 }
	row[key] += 1
	state.actors.nomads.stats.contractsByKind[kind] = row
}

function carrierOf({ state, contract }: CarrierParams): CarrierResult {
	return state.actors.nomads.arkships.find((entry) => entry.id === contract.carrier)
}

function operatorOf({ state, contract }: OperatorParams): number {
	return carrierOf({ state, contract })?.empire ?? -1
}

function activeKind({ state, issuer, kind }: KindParams): boolean {
	return state.actors.nomads.contracts.some((contract) => contract.issuer === issuer && contract.kind === kind)
}

function flagged({ state, system, flag }: FlagParams): boolean {
	return state.actors.nomads.flags.some((entry) => entry.flag === flag && entry.system === system && entry.until > state.day)
}

function monthlyIncome({ state, empire, resource, mult, floor, cap }: IncomeParams): void {
	const stock = state.stockpiles[empire]!
	const net = (stock.net as Record<string, number>)[resource]
	const resources = stock.resources as Record<string, number>
	if (net === undefined || resources[resource] === undefined) return
	resources[resource]! += Math.min(cap, Math.max(floor, mult * Math.max(0, net))) // add_monthly_resource_mult, the clamp used by story-effects and situations
}

function open({ state, issuer, kind, system, resource, days, body }: OpenParams): Contract {
	const { nomads } = state.actors
	const contract: Contract = { id: nomads.nextId++, kind, progress: 0, issuer, carrier: -1, resource, system, expires: state.day + days, started: -1, targets: [], stage: 0, body, sites: [] }
	nomads.contracts.push(contract)
	nomads.stats.contractsIssued += 1
	bump({ state, kind, key: "issued" })
	return contract
}

function holdsEthic({ state, issuer, ids }: EthicParams): boolean {
	return state.governments[issuer]!.ethics.some((ethic) => ids.includes(ethic))
}

function weakerThanNeighbor({ state, issuer }: IssuerParams): boolean {
	for (let other = 0; other < state.galaxy.homes.length; other++) {
		if (other === issuer || ACTOR_ROSTER.kindOf({ state, empire: other }) !== "regular" || RELATIONS.borderDistance({ state, a: issuer, b: other }) !== NEIGHBOR_DISTANCE) continue
		if (!RELATIONS.rivalsOf({ state, empire: issuer }).includes(other) && !RELATIONS.atWar({ state, a: issuer, b: other })) continue
		if (COMMUNITY_SCOPES.relation({ state, subject: other, other: issuer }).power.all >= SUPERIOR) return true
	}
	return false
}

function weighted<Row extends { weight: number }>({ state, rows }: WeightedParams<Row>): Row | undefined {
	const total = rows.reduce((sum, row) => sum + row.weight, 0)
	if (total <= 0) return undefined
	let roll = STATE.rng({ state }).random() * total
	return rows.find((row) => row.weight > 0 && (roll -= row.weight) < 0)
}

function pay({ state, contract, trade, resource, amount, size }: PayParams): number {
	const operator = operatorOf({ state, contract })
	const stock = state.stockpiles[operator]!.resources
	const { events } = state.actors.nomads
	if (events.downtime[operator] === true) {
		stock.trade += trade * penalizedBonus({ state, empire: operator }) // contract_scaling_reward_effect, nomads_effects.txt:6104-6111: only trade, then nomads.6998 clears the flag
		events.downtime[operator] = false
	} else {
		const multiplier = bonus({ state, empire: operator })
		stock.trade += trade * multiplier
		stock[resource as keyof typeof stock] += amount * multiplier
	}
	stock.influence += REWARD_INFLUENCE[size]
	OPINION.add({ state, holder: contract.issuer, target: operator, modifier: OPINION_ID[size] })
	TRUST.add({ state, holder: contract.issuer, target: operator, amount: REWARD_TRUST[size] })
	const { nomads } = state.actors
	nomads.completed[operator] = (nomads.completed[operator] ?? 0) + 1
	nomads.stats.contractsDone += 1
	bump({ state, kind: contract.kind, key: "done" })
	const kinds = nomads.kindsDone[operator] ?? []
	if (!kinds.includes(contract.kind)) nomads.kindsDone[operator] = [...kinds, contract.kind]
	nomads.contracts = nomads.contracts.filter((entry) => entry !== contract)
	return operator
}

export const NOMAD_CONTRACT_SHARED = { bonus, bump, open, holdsEthic, carrierOf, operatorOf, activeKind, flagged, monthlyIncome, pay, weighted, weakerThanNeighbor, SUPERIOR }
