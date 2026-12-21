import { COMMUNITY_SCOPES } from "@/model/starreach/diplomacy/community/scopes"
import { RELATIONS } from "@/model/starreach/diplomacy/relations"
import { INTEL } from "@/model/starreach/espionage/intel"
import { FLEETS } from "@/model/starreach/fleets"
import { PROGRESSION } from "@/model/starreach/leaders/progression"
import { NOMAD_CONTRACT_SHARED } from "@/model/starreach/nomads/contracts/shared"
import type { EspionageRow, NetworkParams, ProjectParams, TargetParams } from "@/model/starreach/nomads/contracts/kinds/espionage/types"
import type { KindModule, ProgressParams } from "@/model/starreach/nomads/contracts/kinds/types"
import type { AcceptParams, ContractRef, IssueParams } from "@/model/starreach/nomads/contracts/types"
import { NOMAD_LEVELS } from "@/model/starreach/nomads/levels"
import { STARBASE_RECORDS } from "@/model/starreach/starbases/records"
import { STATE } from "@/model/starreach/state"
import { ACTOR_ROSTER } from "@/model/starreach/actors/roster"

const DAYS_PER_MONTH = PROGRESSION.DAYS_PER_YEAR / 12
const WEIGHT = 10 // events/nomads_events_1.txt:10368 random_list "Espionage"
const MIN_SPY_LEVEL = 9 // nomads_events_1.txt:10424 has_spy_power > 9
const NETWORK_FLAG_DAYS = 3600 // scripted_effects/nomads_effects.txt:5863 set_timed_spynetwork_flag years = 10
const PROJECT_DAYS = 30 // special_projects/06_projects_nomads.txt:938,1006,1062 days_to_research
const TRADE = 1750 // 02_contracts.txt:335 contract_scaling_reward_effect TRADE
const INFLUENCE = 35 // 02_contracts.txt:335 RESOURCE_AMOUNT
const SUPPORT_DAYS = 1200 // nomads_effects.txt:5926 add_modifier nomad_espionage_support days
const BASE_WEIGHT = 7 // nomads_effects.txt:5920 random_list 7 / 1 / 1
const PLAIN_FACTOR = 0.1 // nomads_events_1.txt:10436 contract 1 factor when the target holds more than 3 planets
const SNEAKY_FACTOR = 2.5 // nomads_events_1.txt:10388
const WEAK_FACTOR = 1.5 // nomads_events_1.txt:10401
const NICE_FACTOR = 0.5 // nomads_events_1.txt:10378
const SNEAKY_CIVICS = ["cutthroat-politics", "shadow-council", "secret-societies", "criminal-heritage", "secret-societies-corporate", "hive-bodysnatcher", "hive-familiar-face", "machine-spybots"] // nomads_events_1.txt:10389-10397
const NEIGHBOR_DISTANCE = 1 // any_neighbor_country, the border distance community/scopes uses
const OVERWHELMING = 4 // relative_power value overwhelming, the top of community/scopes levelOf
const PLANET_PROJECTS = 2 // nomads_effects.txt:5870-5900 two planet projects against one starbase project, one weight each
const KINDS = ["espionage-support", "espionage-support-2", "espionage-support-3", "espionage-support-4"] as const
const ROWS: EspionageRow[] = [
	{ kind: "espionage-support", cost: 500, max: 1, minPlanets: 0, maxPlanets: 3, extra: 0, intel: 10 }, // 02_contracts.txt:233,246-249
	{ kind: "espionage-support-2", cost: 1000, max: 2, minPlanets: 4, maxPlanets: 7, extra: 1, intel: 20 }, // :393,411-421
	{ kind: "espionage-support-3", cost: 1500, max: 3, minPlanets: 8, maxPlanets: 13, extra: 2, intel: 30 }, // :553
	{ kind: "espionage-support-4", cost: 2000, max: 4, minPlanets: 14, maxPlanets: Number.POSITIVE_INFINITY, extra: 3, intel: 40 }, // :714
]
const BY_KIND = new Map(ROWS.map((row) => [row.kind, row]))

function planetsOf({ state, target }: TargetParams): number {
	return state.colonies.filter((colony) => colony.empire === target).length
}

function isDefault({ state, empire }: { state: IssueParams["state"]; empire: number }): boolean {
	const kind = ACTOR_ROSTER.kindOf({ state, empire })
	return kind === "regular" || kind === "nomad"
}

function networkFlag({ issuer, target }: { issuer: number; target: number }): string {
	return `spy-support:${issuer}:${target}`
}

function networks({ state, issuer }: NetworkParams) {
	return state.espionage.networks.filter((network) => network.empire === issuer && network.level > MIN_SPY_LEVEL && isDefault({ state, empire: network.target }) && !NOMAD_CONTRACT_SHARED.flagged({ state, system: -1, flag: networkFlag({ issuer, target: network.target }) }))
}

function weight({ state, issuer }: IssueParams): number {
	if (KINDS.some((kind) => NOMAD_CONTRACT_SHARED.activeKind({ state, issuer, kind }))) return 0 // espionage_support_contract_active
	const mine = state.espionage.networks.filter((network) => network.empire === issuer)
	if (mine.length === 0) return 0 // factor 0 unless an unflagged spy network or an envoy on a spy network exists (every network is staffed by an envoy)
	const government = state.governments[issuer]!
	let result = WEIGHT
	const xenophile = government.ethics.some((ethic) => ethic.endsWith("open"))
	if (!state.traditions[issuer]?.trees.includes("subterfuge") && xenophile && government.civics.includes("warrior-culture") && state.empireTypes[issuer]!.origin === "heirs-of-the-khan") result *= NICE_FACTOR
	if (government.civics.some((civic) => SNEAKY_CIVICS.includes(civic))) result *= SNEAKY_FACTOR
	if (hasOverwhelmingNeighbor({ state, issuer })) result *= WEAK_FACTOR
	return result
}

function hasOverwhelmingNeighbor({ state, issuer }: NetworkParams): boolean {
	for (let other = 0; other < state.galaxy.homes.length; other++) {
		if (other !== issuer && isDefault({ state, empire: other }) && RELATIONS.borderDistance({ state, a: issuer, b: other }) === NEIGHBOR_DISTANCE && COMMUNITY_SCOPES.relation({ state, subject: other, other: issuer }).power.all === OVERWHELMING) return true
	}
	return false
}

function innerWeight({ state, row, target }: { state: IssueParams["state"]; row: EspionageRow; target: number }): number {
	const planets = planetsOf({ state, target })
	if (row.kind === "espionage-support") return planets > 3 ? PLAIN_FACTOR : 1
	if (row.kind === "espionage-support-2") return planets < 3 || planets > 7 ? 0 : 1
	if (row.kind === "espionage-support-3") return planets < 7 || planets > 13 ? 0 : 1
	return planets <= 13 ? 0 : 1
}

function systemsWithColony({ state, target }: TargetParams): number[] {
	const found = new Set<number>()
	for (const colony of state.colonies) if (colony.empire === target && state.galaxy.systemOwner[colony.system] === target) found.add(colony.system)
	return [...found]
}

function issue({ state, issuer }: IssueParams): boolean {
	const candidates = networks({ state, issuer })
	if (candidates.length === 0) return true
	const network = STATE.rng({ state }).choice(candidates)
	const { target } = network
	const row = NOMAD_CONTRACT_SHARED.weighted({ state, rows: ROWS.map((entry) => ({ entry, weight: innerWeight({ state, row: entry, target }) })) })?.entry
	const systems = systemsWithColony({ state, target })
	state.actors.nomads.flags.push({ flag: networkFlag({ issuer, target }), system: -1, until: state.day + NETWORK_FLAG_DAYS })
	if (row === undefined || systems.length === 0) return true
	const planets = planetsOf({ state, target })
	if (planets < row.minPlanets || planets > row.maxPlanets) return true
	NOMAD_CONTRACT_SHARED.open({ state, issuer, kind: row.kind, system: STATE.rng({ state }).choice(systems), resource: "influence", days: 1800, body: -1 })
	return true
}

function canOperate({ state, arkship, contract }: AcceptParams): boolean {
	const target = state.galaxy.systemOwner[contract.system]!
	if (target < 0 || networkOf({ state, issuer: contract.issuer, target }) === undefined) return false // possible_issuer: an envoy on the spy network task against the system owner
	if (state.actors.nomads.contracts.some((entry) => entry.carrier >= 0 && KINDS.some((kind) => kind === entry.kind) && NOMAD_CONTRACT_SHARED.operatorOf({ state, contract: entry }) === arkship.empire)) return false // possible_operator: one contract_espionage_support_chain at a time
	return FLEETS.travelDays({ state, from: arkship.system, to: contract.system, speed: NOMAD_LEVELS.ARKSHIP_SPEED }) >= 0 // contract_target_system_reachable
}

function networkOf({ state, issuer, target }: { state: IssueParams["state"]; issuer: number; target: number }) {
	return state.espionage.networks.find((network) => network.empire === issuer && network.target === target)
}

function planetProject({ state, target, flagged }: ProjectParams): { system: number; project: number } | undefined {
	const open = state.colonies.filter((colony) => colony.empire === target && !flagged.includes(colony.body))
	if (open.length === 0) return undefined
	const colony = STATE.rng({ state }).choice(open)
	flagged.push(colony.body)
	return { system: colony.system, project: STATE.rng({ state }).randint(0, PLANET_PROJECTS - 1) }
}

function additionalProject({ state, target, flagged }: ProjectParams): { system: number; project: number } | undefined {
	const branch = STATE.rng({ state }).randint(0, PLANET_PROJECTS)
	if (branch < PLANET_PROJECTS) {
		const found = planetProject({ state, target, flagged })
		return found === undefined ? undefined : { system: found.system, project: branch }
	}
	const bases = STARBASE_RECORDS.ofEmpire({ state, empire: target })
	return bases.length === 0 ? undefined : { system: STATE.rng({ state }).choice(bases).system, project: PLANET_PROJECTS }
}

function accepted({ state, contract }: ContractRef): void {
	const row = BY_KIND.get(contract.kind)!
	const target = state.galaxy.systemOwner[contract.system]!
	contract.targets = [target]
	const flagged: number[] = []
	const colonies = state.colonies.filter((colony) => colony.empire === target && colony.system === contract.system)
	contract.sites = []
	if (row.kind === "espionage-support-4") contract.sites.push({ system: contract.system, project: 0 })
	else if (colonies.length > 0) {
		const colony = STATE.rng({ state }).choice(colonies)
		flagged.push(colony.body)
		contract.sites.push({ system: contract.system, project: 0 })
	}
	for (let index = 0; index < row.extra; index++) {
		const site = additionalProject({ state, target, flagged })
		if (site !== undefined) contract.sites.push(site)
	}
}

function success({ state, contract }: ContractRef): void {
	const row = BY_KIND.get(contract.kind)!
	const target = contract.targets[0]!
	const counter = contract.stage
	INTEL.add({ state, holder: contract.issuer, target, amount: row.intel })
	const outcome = NOMAD_CONTRACT_SHARED.weighted({ state, rows: [{ mult: 1, weight: BASE_WEIGHT }, { mult: 2, weight: 1 + counter }, { mult: counter, weight: counter }] }) // nomads_effects.txt:5918-5951
	if (outcome !== undefined && networkOf({ state, issuer: contract.issuer, target }) !== undefined) state.actors.nomads.supports.push({ empire: contract.issuer, target, until: state.day + SUPPORT_DAYS, mult: outcome.mult })
	NOMAD_CONTRACT_SHARED.pay({ state, contract, trade: TRADE, resource: "influence", amount: INFLUENCE, size: "regular" })
}

function progress({ state, contract, arkship }: ProgressParams): void {
	const site = contract.sites[0]
	if (site === undefined || arkship.system !== site.system) return
	contract.progress += DAYS_PER_MONTH
	if (contract.progress < PROJECT_DAYS) return
	contract.progress = 0
	contract.stage += 1
	contract.sites.shift()
	if (contract.stage >= BY_KIND.get(contract.kind)!.max) {
		success({ state, contract })
		return
	}
	const next = contract.sites[0]
	if (next !== undefined) contract.system = next.system
}

function aborted({ state, contract }: ContractRef): boolean {
	return !state.actors.nomads.arkships.some((arkship) => arkship.id === contract.carrier)
}

function moduleOf(row: EspionageRow, listed: boolean): KindModule {
	return { weight: listed ? weight : () => 0, issue, canOperate, accepted, progress, aborted, cost: row.cost, days: 1800, size: "regular", issuerAborted: () => false }
}

export const NOMAD_ESPIONAGE: Record<string, KindModule> = Object.fromEntries(ROWS.map((row, index) => [row.kind, moduleOf(row, index === 0)]))
