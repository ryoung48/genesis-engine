import { BLOCKERS } from "@/model/starreach/colonies/blockers"
import { EVENT_MODIFIERS } from "@/model/starreach/events/modifiers"
import { PROGRESSION } from "@/model/starreach/leaders/progression"
import { NOMAD_CONTRACT_SHARED } from "@/model/starreach/nomads/contracts/shared"
import type { KindModule, ProgressParams } from "@/model/starreach/nomads/contracts/kinds/types"
import type { PlanetQuery, SystemQuery } from "@/model/starreach/nomads/contracts/kinds/support/types"
import type { ContractRef, IssueParams } from "@/model/starreach/nomads/contracts/types"
import { STATE } from "@/model/starreach/state"
import { TABLES } from "@/model/starreach/tables"

const C = TABLES.nomads().constants[0]
const DAYS_PER_MONTH = PROGRESSION.DAYS_PER_YEAR / 12
const ISSUE_COST = 1000 // 02_contracts.txt contract_megastructure_support / contract_clear_blockers cost
const SUPPORT_WEIGHT = 50 // nomads_events_1.txt:10647
const SUPPORT_TIME = 360 // 02_contracts.txt:1318 time_to_accept
const SUPPORT_TRADE = 4250 // 02_contracts.txt:1440 contract_scaling_reward_effect TRADE
const SUPPORT_ENGINEERING = 850 // 02_contracts.txt:1440 RESOURCE_AMOUNT
const SUPPORT_DAYS = 30 // 06_projects_nomads.txt:1119 days_to_research
const ASSISTANCE_SPEED = 2.5 // static_modifiers/25_static_modifiers_nomads.txt:675 nomad_construction_assistance megastructure_build_speed_mult
const ASSISTANCE_DAYS = 365 // 06_projects_nomads.txt:1135 years = 1
const CLEAR_WEIGHT = 10 // nomads_events_1.txt clear blockers option weight
const CLEAR_TRADE = 1750 // 02_contracts.txt:2045 contract_scaling_reward_effect TRADE
const CLEAR_MINERALS = 350 // 02_contracts.txt:2045 RESOURCE_AMOUNT
const CLEAR_DAYS = 30 // 06_projects_nomads.txt:1170 days_to_research
const CLEAR_TECH = "planetary-engineering" // 02_contracts.txt:1982 tech_planetary_engineering
const NATURAL_BLOCKERS = ["ridge", "fire-vent", "predator-range", "thicket", "toxic-bloom", "chasm", "sink-sand", "miasma-fen", "ice-sheet", "radioactive-wasteland", "city-ruins"] // nomads_effects.txt:6046-6091 clear_natural_blockers_effect, ids through renames.BLOCKERS

function upgrading({ state, system, issuer }: SystemQuery): boolean {
	return state.megastructures.sites.some((site) => site.empire === issuer && site.system === system && site.target !== "") // issued_abort_trigger: a megastructure upgrading or a build order in the system
}

function supportSystems({ state, issuer }: Pick<SystemQuery, "state" | "issuer">): number[] {
	const found = new Set<number>()
	for (const site of state.megastructures.sites) if (site.empire === issuer && site.target !== "") found.add(site.system)
	return [...found]
}

function supportWeight({ state, issuer }: IssueParams): number {
	if (NOMAD_CONTRACT_SHARED.activeKind({ state, issuer, kind: "megastructure-support" })) return 0
	return supportSystems({ state, issuer }).length === 0 ? 0 : SUPPORT_WEIGHT
}

function supportIssue({ state, issuer }: IssueParams): boolean {
	const systems = supportSystems({ state, issuer })
	if (systems.length === 0) return false
	NOMAD_CONTRACT_SHARED.open({ state, issuer, kind: "megastructure-support", system: STATE.rng({ state }).choice(systems), resource: "engineering", days: SUPPORT_TIME, body: -1 })
	return true
}

function supportProgress({ state, contract }: ProgressParams): void {
	if (contract.stage === 0) {
		EVENT_MODIFIERS.add({ state, modifier: { empire: contract.issuer, key: "megastructure-build-speed", value: ASSISTANCE_SPEED, until: state.day + ASSISTANCE_DAYS, chain: -1 } }) // on_start: the system owner gets nomad_construction_assistance
		contract.stage = 1
	}
	contract.progress += DAYS_PER_MONTH
	if (contract.progress < SUPPORT_DAYS) return
	NOMAD_CONTRACT_SHARED.pay({ state, contract, trade: SUPPORT_TRADE, resource: "engineering", amount: SUPPORT_ENGINEERING, size: "small" })
}

function supportAborted({ state, contract }: ContractRef): boolean {
	return !upgrading({ state, system: contract.system, issuer: contract.issuer })
}

function blockersOf({ state, body }: { state: IssueParams["state"]; body: number }): string[] {
	return (state.worlds.deposits.blockers[body] ?? []).filter((id) => NATURAL_BLOCKERS.includes(id))
}

function plannedBody({ state, issuer, system }: PlanetQuery): number {
	let best = -1
	let most = 0
	for (const colony of state.colonies) {
		if (colony.empire !== issuer || state.worlds.bodies.system[colony.body] !== system) continue
		const count = blockersOf({ state, body: colony.body }).length
		if (count > most) {
			best = colony.body
			most = count
		}
	}
	return best
}

function clearSystems({ state, issuer }: Pick<PlanetQuery, "state" | "issuer">): number[] {
	const found = new Set<number>()
	for (const colony of state.colonies) if (colony.empire === issuer && blockersOf({ state, body: colony.body }).length > 0) found.add(state.worlds.bodies.system[colony.body]!)
	return [...found]
}

function clearWeight({ state, issuer }: IssueParams): number {
	if (NOMAD_CONTRACT_SHARED.activeKind({ state, issuer, kind: "clear-blockers" })) return 0
	return clearSystems({ state, issuer }).length === 0 ? 0 : CLEAR_WEIGHT
}

function clearIssue({ state, issuer }: IssueParams): boolean {
	const systems = clearSystems({ state, issuer })
	if (systems.length === 0) return false
	NOMAD_CONTRACT_SHARED.open({ state, issuer, kind: "clear-blockers", system: STATE.rng({ state }).choice(systems), resource: "minerals", days: C.contractTimeBase, body: -1 })
	return true
}

function clearAccepted({ state, contract }: ContractRef): void {
	contract.body = plannedBody({ state, issuer: contract.issuer, system: contract.system }) // on_accept: ordered_system_planet_colony by num_uncleared_blockers
}

function clearProgress({ state, contract }: ProgressParams): void {
	contract.progress += DAYS_PER_MONTH
	if (contract.progress < CLEAR_DAYS) return
	const body = contract.body
	NOMAD_CONTRACT_SHARED.pay({ state, contract, trade: CLEAR_TRADE, resource: "minerals", amount: CLEAR_MINERALS, size: "small" })
	for (const blocker of blockersOf({ state, body })) BLOCKERS.remove({ state, body, blocker }) // on_success clear_natural_blockers_effect
}

function clearAborted({ state, contract }: ContractRef): boolean {
	return contract.body < 0 || blockersOf({ state, body: contract.body }).length === 0 // abort_trigger: the carrier planet no longer has a natural blocker
}

export const NOMAD_SUPPORT: Record<string, KindModule> = {
	"megastructure-support": { weight: supportWeight, issue: supportIssue, canOperate: () => true, accepted: () => undefined, progress: supportProgress, aborted: supportAborted, cost: ISSUE_COST, days: SUPPORT_TIME, size: "small", issuerAborted: () => false },
	"clear-blockers": {
		weight: clearWeight,
		issue: clearIssue,
		canOperate: ({ state, arkship }) => state.techs[arkship.empire]!.includes(CLEAR_TECH),
		accepted: clearAccepted,
		progress: clearProgress,
		aborted: clearAborted,
		cost: ISSUE_COST,
		days: C.contractTimeBase,
		size: "small",
		issuerAborted: () => false,
	},
}
