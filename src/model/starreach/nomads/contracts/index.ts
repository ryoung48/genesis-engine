import { ACTOR_ROSTER } from "@/model/starreach/actors/roster"
import { RELATIONS } from "@/model/starreach/diplomacy/relations"
import { OPINION } from "@/model/starreach/diplomacy/relations/opinion"
import { EMPIRE_TYPES } from "@/model/starreach/empire-types"
import { BODIES } from "@/model/starreach/generation/bodies"
import { PROGRESSION } from "@/model/starreach/leaders/progression"
import { NOMAD_KINDS } from "@/model/starreach/nomads/contracts/kinds"
import { NOMAD_CONTRACT_EVENTS } from "@/model/starreach/nomads/contracts/events"
import { NOMAD_CONTRACT_SHARED } from "@/model/starreach/nomads/contracts/shared"
import { NOMAD_HARVEST } from "@/model/starreach/nomads/harvest"
import { NOMAD_LANES } from "@/model/starreach/nomads/lanes"
import { NOMAD_LEVELS } from "@/model/starreach/nomads/levels"
import type { AcceptParams, ActiveParams, CancelParams, CapableParams, CompleteParams, ContractRef, IssueParams, OptionWeight, SystemResourceParams } from "@/model/starreach/nomads/contracts/types"
import type { Contract, EmpireRef, StateRef } from "@/model/starreach/nomads/types"
import { STATE } from "@/model/starreach/state"
import { TABLES } from "@/model/starreach/tables"

const C = TABLES.nomads().constants[0]
const OPINION_POOR = TABLES.diplomacy().constants[0].opinionPoor
const DAYS_PER_YEAR = PROGRESSION.DAYS_PER_YEAR
const ISSUE_COST = 1000 // common/inline_scripts/contracts/HarvestResource.txt:10 cost
const REWARD_TRADE = 1750 // HarvestResource.txt:178 contract_scaling_reward_effect TRADE
const REWARD_RESOURCE = 350 // HarvestResource.txt:178 RESOURCE_AMOUNT
const ISSUE_DELAY_DAYS = 15 // events/nomads_events_1.txt:10092 country_event nomads.3001 days = 15
const ISSUE_DELAY_RANDOM_DAYS = 340 // nomads_events_1.txt:10092 random = 340
const NOTHING_WEIGHT = 10 // nomads_events_1.txt:10141 random_list "Chance of nothing"
const HARVEST_WEIGHT = 20 // nomads_events_1.txt:10168 random_list "Harvest"
const DEFICIT_FACTOR = 5 // nomads_events_1.txt:10176 "more likely if deficit"
const FLAG_DAYS = 1800 // nomads_events_1.txt:10355 set_timed_star_flag issued_harvest_contract days = 1800
const CROWD_LARGE = 15 // nomads_events_1.txt:10112-10122 count_country count >= 15, then count_issued_contracts = 0
const CROWD_MEDIUM = 10 // nomads_events_1.txt:10124-10129 count >= 10, then count_issued_contracts <= 1
const ISSUED_LARGE = 0
const ISSUED_MEDIUM = 1
const ISSUED_SMALL = 2 // nomads_events_1.txt:10132 else count_issued_contracts <= 2
const HARVEST_RESOURCES = ["minerals", "energy", "consumer-goods", "alloys", "volatile-particulates", "nebular-gas", "lattice-crystals", "living-metal", "nanites"] // nomads_events_1.txt:10300+ AIHarvestOption order
const DEFICIT_CHECKED = ["minerals", "energy", "alloys", "nebular-gas", "lattice-crystals", "volatile-particulates"] as const // nomads_events_1.txt:10176-10187 has_deficit list
const INWARDS_PERFECTION = "inwards-perfection" // scripted_triggers/09_scripted_triggers_nomads.txt:462
const POMPOUS_PURISTS = "pompous-purists" // nomads_events_1.txt:10153
const SCAN_DAYS = 90 // common/scripted_variables/10_scripted_variables_nomads.txt:342 @arkship_deep_scan_required_progress_base
const SCAN_TRADE = 1750 // 02_contracts.txt:1041 contract_scaling_reward_effect TRADE
const SCAN_PHYSICS = 350 // 02_contracts.txt:1041 RESOURCE_AMOUNT
const WAYSTATION_INFLUENCE = 35 // 02_contracts.txt build waystation on_success RESOURCE_AMOUNT
const DEEP_SCAN_TECHS = ["arkship-tier-2", "arkship-tier-3", "sensors-2", "arkship-system-scanner"] // 02_contracts.txt:928-934 potential_operator
const FLAG_DEEP_SCAN_DAYS = 3600 // nomads_events_1.txt:10468 set_timed_star_flag issued_deep_scan_contract
const FAILED_OPINION = { small: "failed-contract-small", regular: "failed-contract-regular", large: "failed-contract-large" } as const
const OPTION_BASE: [string, number][] = [ // nomads_events_1.txt:10100-11410 nomads.3001 random_list option weights; kinds without an execution path are counted in stats.unbuiltOptions
	["scan-debris", 10], ["prisoner-disposal", 10], ["pest-control", 10], ["join-war", 10], ["stellar-ignition", 10],
]
const MATERIALIST_CIVICS = ["eager-explorers", "hive-stargazers", "privatized-exploration", "machine-exploration-protocol"] // nomads_events_1.txt:10410-10418 deep scan x2 civics
const ALL_SCANNED_FACTOR = 0.25
const BOXED_IN_FACTOR = 3
const DEEP_SCAN_BASE = 20
const BUILD_WAYSTATION_BASE = 10

function canAccept({ state, empire }: EmpireRef): boolean {
	return isNomadEmpire({ state, empire }) && !RELATIONS.genocidal({ state, empire }) && !state.governments[empire]!.civics.includes(INWARDS_PERFECTION)
}

function isNomadEmpire({ state, empire }: EmpireRef): boolean {
	return state.governments[empire]?.nomadic === true && ACTOR_ROSTER.kindOf({ state, empire }) === "nomad"
}

function willingNomad({ state, issuer }: IssueParams): boolean {
	for (let nomad = 0; nomad < state.galaxy.homes.length; nomad++) {
		if (!canAccept({ state, empire: nomad }) || !RELATIONS.hasContact({ state, a: issuer, b: nomad }) || RELATIONS.atWar({ state, a: issuer, b: nomad })) continue
		if (OPINION.of({ state, holder: issuer, target: nomad }) > OPINION_POOR) return true
	}
	return false
}

function crowded({ state, issuer }: IssueParams): boolean {
	let defaults = 0
	for (let empire = 0; empire < state.galaxy.homes.length; empire++) {
		const kind = ACTOR_ROSTER.kindOf({ state, empire })
		if ((kind === "regular" || kind === "nomad") && !state.wars.eliminated.includes(empire)) defaults += 1
	}
	const issued = state.actors.nomads.contracts.filter((contract) => contract.issuer === issuer).length
	if (defaults >= CROWD_LARGE) return issued > ISSUED_LARGE
	if (defaults >= CROWD_MEDIUM) return issued > ISSUED_MEDIUM
	return issued > ISSUED_SMALL
}

function eligible({ state, issuer }: IssueParams): boolean {
	if (ACTOR_ROSTER.kindOf({ state, empire: issuer }) !== "regular" || !ACTOR_ROSTER.runsAi({ state, empire: issuer }) || state.wars.eliminated.includes(issuer)) return false
	if (RELATIONS.genocidal({ state, empire: issuer }) || state.crisisPaths.records.some((record) => record.empire === issuer && record.declared)) return false
	return willingNomad({ state, issuer }) && !crowded({ state, issuer })
}

function inDeficit({ state, issuer }: IssueParams): boolean {
	const stock = state.stockpiles[issuer]!
	return DEFICIT_CHECKED.some((resource) => stock.resources[resource] + stock.net[resource] < 0)
}

function nothingWeight({ state, issuer }: IssueParams): number {
	const government = state.governments[issuer]!
	let weight = NOTHING_WEIGHT
	if (government.ethics.includes("insular")) weight *= 3
	if (government.ethics.includes("fanatic-insular")) weight *= 5
	if (government.civics.includes(POMPOUS_PURISTS)) weight *= 2
	if (EMPIRE_TYPES.gestalt({ empireType: state.empireTypes[issuer]! })) weight *= 4
	if (state.empireTypes[issuer]!.kind === "megacorp") weight *= 0.1
	return weight
}

function harvestWeight({ state, issuer }: IssueParams): number {
	if (state.actors.nomads.contracts.some((contract) => contract.issuer === issuer)) return 0 // harvest_contract_active, HarvestResource.txt on_issue
	return HARVEST_WEIGHT * (inDeficit({ state, issuer }) ? DEFICIT_FACTOR : 1)
}

function depleted({ state, system }: SystemResourceParams): boolean {
	return BODIES.ofSystem({ state, system }).some((body) => state.actors.nomads.blocked.some((entry) => entry.body === body && entry.until > state.day))
}

function resourceBodies({ state, system, resource }: SystemResourceParams & { resource: string }): number[] {
	return NOMAD_HARVEST.targets({ state, system }).filter((body) => NOMAD_HARVEST.sizesOf({ state, body })[resource] !== undefined && (NOMAD_HARVEST.sizesOf({ state, body })[resource] ?? 0) > 0)
}

function issueHarvest({ state, issuer }: IssueParams): void {
	const { nomads } = state.actors
	const rng = STATE.rng({ state })
	const open: number[] = []
	state.galaxy.systemOwner.forEach((owner, system) => {
		if (owner === issuer && !NOMAD_CONTRACT_SHARED.flagged({ state, system, flag: "harvest" }) && !depleted({ state, system })) open.push(system)
	})
	if (open.length === 0) return
	const system = rng.choice(open)
	const present = HARVEST_RESOURCES.filter((resource) => resourceBodies({ state, system, resource }).length > 0)
	nomads.flags.push({ flag: "harvest", system, until: state.day + FLAG_DAYS })
	if (present.length === 0) return
	const resource = rng.choice(present)
	nomads.contracts.push({ id: nomads.nextId++, kind: "harvest", progress: 0, issuer, carrier: -1, resource, system, expires: state.day + C.contractTimeBase, started: -1, targets: [], stage: 0, body: -1, sites: [] })
	nomads.stats.contractsIssued += 1
	NOMAD_CONTRACT_SHARED.bump({ state, kind: "harvest", key: "issued" })
}

function capable({ arkship }: Pick<CapableParams, "arkship">): boolean {
	const level = NOMAD_LEVELS.of({ level: arkship.level })
	return !arkship.disabled && ((level.kind === "science" && level.rank > 0) || arkship.spinal === "arkship-system-scanner")
}

function operatorQualifies({ state, arkship }: CapableParams): boolean {
	return DEEP_SCAN_TECHS.some((tech) => state.techs[arkship.empire]!.includes(tech)) && capable({ arkship })
}

function contractorExists({ state, issuer }: IssueParams): boolean {
	return state.actors.nomads.arkships.some((arkship) => RELATIONS.hasContact({ state, a: issuer, b: arkship.empire }) && capable({ arkship }))
}

function scannable({ state, system }: SystemResourceParams): number[] {
	return NOMAD_HARVEST.targets({ state, system }).filter((body) => !state.actors.nomads.scanned.includes(body))
}

function borderSystems({ state, issuer }: IssueParams): number[] {
	const found: number[] = []
	state.galaxy.systemOwner.forEach((owner, system) => {
		if (owner === issuer) found.push(system)
	})
	return found
}

function deepScanWeight({ state, issuer }: IssueParams): number {
	if (NOMAD_CONTRACT_SHARED.activeKind({ state, issuer, kind: "deep-scan" }) || !contractorExists({ state, issuer })) return 0
	const government = state.governments[issuer]!
	const own = borderSystems({ state, issuer })
	let weight = DEEP_SCAN_BASE
	if (government.ethics.some((ethic) => ethic.endsWith("materialist")) || government.civics.some((civic) => MATERIALIST_CIVICS.includes(civic))) weight *= 2
	if (own.every((system) => NOMAD_LANES.neighbors({ state, system }).every((other) => state.galaxy.systemOwner[other] !== -1))) weight *= BOXED_IN_FACTOR
	if (!own.some((system) => scannable({ state, system }).length > 0)) weight *= ALL_SCANNED_FACTOR
	return weight
}

function networkMember({ state, issuer }: IssueParams): boolean {
	return state.actors.nomads.arkships.some((arkship) => RELATIONS.holds({ state, kind: "waystation", from: issuer, to: arkship.empire }))
}

function buildWaystationWeight({ state, issuer }: IssueParams): number {
	if (NOMAD_CONTRACT_SHARED.activeKind({ state, issuer, kind: "build-waystation" }) || !networkMember({ state, issuer })) return 0
	let weight = BUILD_WAYSTATION_BASE
	if (state.empireTypes[issuer]!.kind === "megacorp") weight *= 2
	if (state.governments[issuer]!.ethics.some((ethic) => ethic.endsWith("xenophobe"))) weight *= 0.25
	return weight
}

function options({ state, issuer }: IssueParams): OptionWeight[] {
	return [
		{ kind: "nothing", weight: nothingWeight({ state, issuer }) },
		{ kind: "harvest", weight: harvestWeight({ state, issuer }) },
		{ kind: "deep-scan", weight: deepScanWeight({ state, issuer }) },
		{ kind: "build-waystation", weight: buildWaystationWeight({ state, issuer }) },
		...NOMAD_KINDS.kinds().map((kind) => ({ kind, weight: NOMAD_KINDS.of({ kind })!.weight({ state, issuer }) })),
		...OPTION_BASE.map(([kind, weight]) => ({ kind, weight })),
	]
}

function issueDeepScan({ state, issuer }: IssueParams): void {
	const { nomads } = state.actors
	const open = borderSystems({ state, issuer }).filter((system) => !NOMAD_CONTRACT_SHARED.flagged({ state, system, flag: "deep-scan" }) && scannable({ state, system }).length > 0)
	if (open.length === 0) return
	const system = STATE.rng({ state }).choice(open)
	nomads.flags.push({ flag: "deep-scan", system, until: state.day + FLAG_DEEP_SCAN_DAYS })
	nomads.contracts.push({ id: nomads.nextId++, kind: "deep-scan", progress: 0, issuer, carrier: -1, resource: "physics", system, expires: state.day + C.contractTimeBase, started: -1, targets: [], stage: 0, body: -1, sites: [] })
	nomads.stats.contractsIssued += 1
	NOMAD_CONTRACT_SHARED.bump({ state, kind: "deep-scan", key: "issued" })
}

function issueWaystation({ state, issuer }: IssueParams): void {
	const { nomads } = state.actors
	const open = borderSystems({ state, issuer }).filter((system) => !nomads.waystations.some((station) => station.system === system) && !nomads.projects.some((project) => project.system === system))
	if (open.length === 0) return
	const system = STATE.rng({ state }).choice(open)
	nomads.contracts.push({ id: nomads.nextId++, kind: "build-waystation", progress: 0, issuer, carrier: -1, resource: "influence", system, expires: state.day + C.contractTimeBase, started: -1, targets: [], stage: 0, body: -1, sites: [] })
	nomads.stats.contractsIssued += 1
	NOMAD_CONTRACT_SHARED.bump({ state, kind: "build-waystation", key: "issued" })
}

function issueEvent({ state, issuer }: IssueParams): void {
	if (!eligible({ state, issuer })) return
	const rows = options({ state, issuer })
	const total = rows.reduce((sum, row) => sum + row.weight, 0)
	let roll = STATE.rng({ state }).random() * total
	const chosen = rows.find((row) => (roll -= row.weight) < 0)
	if (chosen === undefined || chosen.kind === "nothing") return
	if (chosen.kind === "harvest") issueHarvest({ state, issuer })
	else if (chosen.kind === "deep-scan") issueDeepScan({ state, issuer })
	else if (chosen.kind === "build-waystation") issueWaystation({ state, issuer })
	else if (NOMAD_KINDS.of({ kind: chosen.kind })?.issue({ state, issuer }) === true) return
	else state.actors.nomads.stats.unbuiltOptions[chosen.kind] = (state.actors.nomads.stats.unbuiltOptions[chosen.kind] ?? 0) + 1
}

function schedule({ state }: StateRef): void {
	const { nomads } = state.actors
	const rng = STATE.rng({ state })
	for (let issuer = 0; issuer < state.galaxy.homes.length; issuer++) {
		if (ACTOR_ROSTER.kindOf({ state, empire: issuer }) !== "regular" || !ACTOR_ROSTER.runsAi({ state, empire: issuer })) continue
		nomads.issueAt[issuer] = state.day + ISSUE_DELAY_DAYS + rng.randint(0, ISSUE_DELAY_RANDOM_DAYS)
	}
}

function drop({ state, contract }: ContractRef): void {
	if (contract.carrier >= 0) NOMAD_KINDS.of({ kind: contract.kind })?.stopped?.({ state, contract })
	NOMAD_CONTRACT_SHARED.bump({ state, kind: contract.kind, key: "lapsed" })
	state.actors.nomads.contracts = state.actors.nomads.contracts.filter((entry) => entry !== contract)
	state.actors.nomads.stats.contractsLapsed += 1
}

function cancel({ state, contract, refund }: CancelParams): void {
	if (contract.carrier >= 0) {
		if (refund) state.stockpiles[contract.issuer]!.resources.trade += NOMAD_KINDS.of({ kind: contract.kind })?.cost ?? ISSUE_COST // cancel_contract refund = yes (effects.log) returns the cost paid on accept to the issuer
		const arkship = state.actors.nomads.arkships.find((entry) => entry.id === contract.carrier)
		if (arkship !== undefined) OPINION.add({ state, holder: contract.issuer, target: arkship.empire, modifier: FAILED_OPINION[(NOMAD_KINDS.of({ kind: contract.kind })?.failed ?? NOMAD_KINDS.of({ kind: contract.kind })?.size) ?? "small"] }) // HarvestResource.txt on_cancel opinion_failed_contract_small; 02_contracts.txt on_cancel names the size per contract
	}
	drop({ state, contract })
}

function accept({ state, arkship, contract }: AcceptParams): boolean {
	const { nomads } = state.actors
	if (contract.carrier >= 0 || nomads.contracts.some((entry) => entry.carrier === arkship.id)) return false // MAX_CONTRACTS_PER_COLONY_CARRIER 1
	if (nomads.contracts.some((entry) => entry.carrier >= 0 && entry.kind === contract.kind && entry.resource === contract.resource && NOMAD_CONTRACT_SHARED.operatorOf({ state, contract: entry }) === arkship.empire)) return false // possible_operator: not already doing the same contract (HarvestResource.txt:73+ has_event_chain)
	if (RELATIONS.atWar({ state, a: arkship.empire, b: contract.issuer })) return false // HarvestResource.txt potential_operator
	if (contract.kind === "deep-scan" && !operatorQualifies({ state, arkship })) return false
	if (contract.kind === "build-waystation" && (!state.techs[arkship.empire]!.includes("waystation-1") || !RELATIONS.holds({ state, kind: "waystation", from: contract.issuer, to: arkship.empire }))) return false
	const module = NOMAD_KINDS.of({ kind: contract.kind })
	if (module !== undefined && !module.canOperate({ state, arkship, contract })) return false
	const cost = module?.cost ?? ISSUE_COST
	const stock = state.stockpiles[contract.issuer]!.resources
	if (stock.trade < cost) return false
	stock.trade -= cost
	contract.carrier = arkship.id
	contract.started = state.day
	if (contract.kind === "harvest") contract.targets = resourceBodies({ state, system: contract.system, resource: contract.resource })
	else if (contract.kind === "deep-scan") contract.targets = scannable({ state, system: contract.system })
	module?.accepted({ state, arkship, contract })
	return true
}

function activeOf({ state, arkship }: ActiveParams): Contract | undefined {
	return state.actors.nomads.contracts.find((contract) => contract.carrier === arkship.id)
}

function complete({ state, arkship, gained }: CompleteParams): void {
	const contract = activeOf({ state, arkship })
	if (contract === undefined || contract.kind !== "harvest" || contract.system !== arkship.system || gained[contract.resource] === undefined) return
	NOMAD_CONTRACT_SHARED.pay({ state, contract, trade: REWARD_TRADE, resource: contract.resource, amount: REWARD_RESOURCE, size: "small" })
}

function progress({ state, contract }: ContractRef): void {
	const arkship = state.actors.nomads.arkships.find((entry) => entry.id === contract.carrier)
	if (arkship === undefined) return
	const module = NOMAD_KINDS.of({ kind: contract.kind })
	if (module !== undefined) {
		NOMAD_CONTRACT_EVENTS.monthly({ state, contract, arkship, cancel }) // on_monthly = nomads.6000
		if (!state.actors.nomads.contracts.includes(contract)) return
		if (arkship.system === contract.system && !arkship.disabled && arkship.destination < 0) module.progress({ state, contract, arkship })
		return
	}
	if (contract.kind === "deep-scan") {
		if (arkship.system !== contract.system || arkship.disabled || arkship.destination >= 0) return
		contract.progress += PROGRESSION.DAYS_PER_YEAR / 12
		if (contract.progress < SCAN_DAYS * Math.max(1, contract.targets.length)) return
		for (const body of contract.targets) if (!state.actors.nomads.scanned.includes(body)) state.actors.nomads.scanned.push(body)
		NOMAD_CONTRACT_SHARED.pay({ state, contract, trade: SCAN_TRADE, resource: "physics", amount: SCAN_PHYSICS, size: "small" })
	} else if (contract.kind === "build-waystation" && state.actors.nomads.waystations.some((station) => station.system === contract.system && station.empire === arkship.empire)) {
		NOMAD_CONTRACT_SHARED.pay({ state, contract, trade: SCAN_TRADE, resource: "influence", amount: WAYSTATION_INFLUENCE, size: "small" })
	}
}

function abandoned({ state, contract }: ContractRef): boolean {
	const years = (state.day - contract.started) / DAYS_PER_YEAR
	if (years >= C.abandonContractMaxYears) return true
	if (years < C.abandonContractMinYears) return false
	return STATE.rng({ state }).random() < 1 - (1 - C.abandonContractChance) ** (PROGRESSION.DAYS_PER_YEAR / 12) // ABANDON_CONTRACT_CHANCE per day over a month (defines:3046)
}

function aborted({ state, contract }: ContractRef): boolean {
	const { nomads } = state.actors
	if (!nomads.arkships.some((arkship) => arkship.id === contract.carrier)) return true
	const module = NOMAD_KINDS.of({ kind: contract.kind })
	if (module !== undefined) return module.aborted({ state, contract })
	if (contract.kind === "build-waystation") return nomads.waystations.some((station) => station.system === contract.system && station.empire !== NOMAD_CONTRACT_SHARED.operatorOf({ state, contract })) // 02_contracts.txt abort_trigger: a waystation by someone else
	if (contract.kind === "deep-scan") return false
	return contract.targets.some((body) => !NOMAD_HARVEST.harvestable({ state, body })) // HarvestResource.txt abort_trigger: a flagged deposit was harvested by another empire
}

function month({ state }: StateRef): void {
	const { nomads } = state.actors
	nomads.flags = nomads.flags.filter((flag) => flag.until > state.day)
	for (const contract of [...nomads.contracts]) {
		if (contract.carrier < 0) {
			if (state.day >= contract.expires || NOMAD_KINDS.of({ kind: contract.kind })?.issuerAborted({ state, contract }) === true) drop({ state, contract }) // time_to_accept, HarvestResource.txt:9; issued_abort_trigger
		} else if (aborted({ state, contract }) || abandoned({ state, contract })) cancel({ state, contract, refund: false })
		else progress({ state, contract })
	}
	NOMAD_CONTRACT_EVENTS.due({ state })
	if (state.day % DAYS_PER_YEAR === 0) schedule({ state }) // on_yearly_pulse_country fires nomads.3000, nomads_events_1.txt:10076
	for (const [key, day] of Object.entries(nomads.issueAt)) {
		if (day > state.day) continue
		delete nomads.issueAt[Number(key)]
		issueEvent({ state, issuer: Number(key) })
	}
}

export const NOMAD_CONTRACTS = { month, accept, activeOf, complete, cancel }
