import { PROGRESSION } from "@/model/starreach/leaders/progression"
import { NOMAD_CONTRACT_SHARED } from "@/model/starreach/nomads/contracts/shared"
import type { ColonyRef, StartupQuery, StartupSystemQuery } from "@/model/starreach/nomads/contracts/kinds/startup/types"
import type { KindModule, ProgressParams } from "@/model/starreach/nomads/contracts/kinds/types"
import type { AcceptParams, ContractRef, IssueParams } from "@/model/starreach/nomads/contracts/types"
import { SECTOR_RECORDS } from "@/model/starreach/sectors/records"
import { STATE } from "@/model/starreach/state"
import { TABLES } from "@/model/starreach/tables"

const C = TABLES.nomads().constants[0]
const DAYS_PER_MONTH = PROGRESSION.DAYS_PER_YEAR / 12
const COST = 500 // 02_contracts.txt:3310 contract_colony_startup cost
const WEIGHT = 50 // events/nomads_events_1.txt:11037 random_list "Colony Startup"
const XENOPHOBE_FACTOR = 0.1 // :11063-11066
const MAX_AGE_YEARS = 10 // :11054, 02_contracts.txt:3329 colony_age_years < 10
const PROJECT_DAYS = 180 // special_projects/06_projects_nomads.txt:1218 days_to_research
const SUPPORT_DAYS = 3600 // :1236-1260 nomad_contract_colony_support_* days = 3600
const TRADE = 750 // 02_contracts.txt:3402 contract_scaling_reward_effect TRADE
const SOCIETY = 150 // RESOURCE_AMOUNT

function supported({ state, colony }: ColonyRef): boolean {
	return state.actors.nomads.colonySupports.some((entry) => entry.kind === "startup" && entry.colony === colony && entry.until > state.day)
}

function ageYears({ state, colony }: ColonyRef): number {
	return (state.day - (state.situations.seen[colony] ?? state.day)) / PROGRESSION.DAYS_PER_YEAR
}

function colonies({ state, issuer }: StartupQuery): number[] {
	const capital = SECTOR_RECORDS.coreOf({ state, empire: issuer })?.capital
	return state.colonies.filter((colony) => colony.empire === issuer && colony.occupier < 0 && capital !== colony.id).map((colony) => colony.id)
}

function fresh({ state, issuer }: StartupQuery): number[] {
	return colonies({ state, issuer }).filter((colony) => ageYears({ state, colony }) < MAX_AGE_YEARS && !supported({ state, colony }))
}

function systemOf({ state, colony }: ColonyRef): number {
	return state.worlds.bodies.system[state.colonies[colony]!.body]!
}

function weight({ state, issuer }: IssueParams): number {
	if (NOMAD_CONTRACT_SHARED.activeKind({ state, issuer, kind: "colony-startup" }) || fresh({ state, issuer }).length === 0) return 0
	return WEIGHT * (state.governments[issuer]!.ethics.some((ethic) => ethic.endsWith("xenophobe")) ? XENOPHOBE_FACTOR : 1)
}

function issue({ state, issuer }: IssueParams): boolean {
	const systems = [...new Set(fresh({ state, issuer }).map((colony) => systemOf({ state, colony })))]
	if (systems.length === 0) return false
	NOMAD_CONTRACT_SHARED.open({ state, issuer, kind: "colony-startup", system: STATE.rng({ state }).choice(systems), resource: "society", days: C.contractTimeBase, body: -1 })
	return true
}

function inSystem({ state, issuer, system }: StartupSystemQuery): number[] {
	return colonies({ state, issuer }).filter((colony) => systemOf({ state, colony }) === system)
}

function accepted({ state, contract }: AcceptParams): void {
	const found = inSystem({ state, issuer: contract.issuer, system: contract.system }).filter((colony) => !supported({ state, colony }))
	contract.body = found.reduce((best, colony) => (best < 0 || ageYears({ state, colony }) > ageYears({ state, colony: best }) ? colony : best), -1) // on_accept ordered_system_planet position 0 by colony_age_years
}

function progress({ state, contract }: ProgressParams): void {
	contract.progress += DAYS_PER_MONTH
	if (contract.progress < PROJECT_DAYS) return
	state.actors.nomads.colonySupports.push({ kind: "startup", colony: contract.body, until: state.day + SUPPORT_DAYS })
	NOMAD_CONTRACT_SHARED.pay({ state, contract, trade: TRADE, resource: "society", amount: SOCIETY, size: "small" })
}

function aborted({ state, contract }: ContractRef): boolean {
	return contract.body < 0 || state.colonies[contract.body]?.empire !== contract.issuer
}

export const NOMAD_STARTUP: Record<string, KindModule> = {
	"colony-startup": { weight, issue, canOperate: () => true, accepted, progress, aborted, cost: COST, days: C.contractTimeBase, size: "small", failed: "regular", issuerAborted: () => false },
}
