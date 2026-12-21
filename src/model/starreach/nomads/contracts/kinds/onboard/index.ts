import { BODIES } from "@/model/starreach/generation/bodies"
import { DEPOSITS } from "@/model/starreach/generation/deposits"
import { EVENT_PROJECTS } from "@/model/starreach/events/projects"
import { NOMAD_CONTRACT_SHARED } from "@/model/starreach/nomads/contracts/shared"
import type { KindModule, ProgressParams } from "@/model/starreach/nomads/contracts/kinds/types"
import type { CandidateParams, OnboardRow } from "@/model/starreach/nomads/contracts/kinds/onboard/types"
import type { ContractRef, IssueParams } from "@/model/starreach/nomads/contracts/types"
import { PROGRESSION } from "@/model/starreach/leaders/progression"
import { STATE } from "@/model/starreach/state"
import { TABLES } from "@/model/starreach/tables"

const DEPOSIT_IDS = new Set(TABLES.deposits().deposits.map((row) => row.id))
const DAYS_PER_MONTH = PROGRESSION.DAYS_PER_YEAR / 12
const BASE_WEIGHT = 20 // nomads_events_1.txt:11130-11396 each onboard option weight 20
const RESEARCH_COST = 1000 // inline_scripts/special_projects/onboard_research_contract_project.txt cost
const RESOURCE_COST = 750 // onboard_resource_contract_project.txt cost
const PROJECT_DEPARTMENT = "engineering" // onboard_resource_contract_project.txt names `$RESEARCH$_technology` with no RESEARCH value; the engineering department is the precedent for projects that name none (tables_distant_stars.py NO_DEPARTMENT)
const TRADE = 1750 // 02_contracts.txt contract_scaling_reward_effect TRADE
const AMOUNT = 350 // RESOURCE_AMOUNT
const ADD_SIZES: [number, number][] = [[1, 25], [3, 60], [5, 15]] // OnboardResourceContract.txt locked_random_list d_$RESOURCE$_$ADD1/ADD3/ADD5$ with weights 25 / 60 / 15
const FOOD_SIZES: [number, number][] = [[3, 25], [5, 60], [7, 15]] // 02_contracts.txt:2833 food ADD1 3, ADD3 5, ADD5 7
const RESEARCH_REWARD = { operator: { mult: 12, floor: 250, cap: 100000 }, issuer: { mult: 18, floor: 350, cap: 100000 } } // scripted_variables/00_scripted_variables.txt:91-96 tier1 / tier2 research reward, min, max
const MATERIAL_REWARD = { mult: 6, floor: 700, cap: 2000 } // 00_scripted_variables.txt:56,61,69 tier1materialreward, tier5materialmin, tier2materialmax
const ISSUE_COST = 1000 // 02_contracts.txt onboard contracts cost = 1000
const ONBOARD_TIME = 1800 // 02_contracts.txt onboard contracts time_to_accept 1800
const MARK_PREFIX = "onboard"

const ROWS: OnboardRow[] = [
	{ kind: "onboard-physics", resource: "physics", research: true, factors: [{ ids: ["rational", "fanatic-rational"], factor: 2 }, { ids: ["fanatic-rational"], factor: 2 }, { ids: ["devout", "fanatic-devout"], factor: 0.5 }], civics: [{ id: "technocracy", factor: 2 }] },
	{ kind: "onboard-society", resource: "society", research: true, factors: [{ ids: ["rational", "fanatic-rational"], factor: 2 }, { ids: ["open", "fanatic-open"], factor: 2 }, { ids: ["insular", "fanatic-insular"], factor: 0.5 }], civics: [{ id: "pompous-purists", factor: 0.5 }] },
	{ kind: "onboard-engineering", resource: "engineering", research: true, factors: [{ ids: ["rational", "fanatic-rational"], factor: 2 }, { ids: ["martial", "fanatic-martial"], factor: 2 }, { ids: ["peaceful", "fanatic-peaceful"], factor: 0.5 }], civics: [{ id: "distinguished-admiralty", factor: 2 }] },
	{ kind: "onboard-minerals", resource: "minerals", research: false, factors: [{ ids: ["insular", "fanatic-insular"], factor: 0.5 }], civics: [{ id: "mining-guilds", factor: 2 }] },
	{ kind: "onboard-energy", resource: "energy", research: false, factors: [{ ids: ["rational", "fanatic-rational"], factor: 2 }, { ids: ["insular", "fanatic-insular"], factor: 0.5 }], civics: [] },
	{ kind: "onboard-food", resource: "food", research: false, factors: [{ ids: ["peaceful", "fanatic-peaceful"], factor: 2 }, { ids: ["insular", "fanatic-insular"], factor: 0.5 }], civics: [{ id: "agrarian-idyll", factor: 2 }] },
] // nomads_events_1.txt:11130-11396 weight modifiers; the fanatic materialist x2 is the second `rational` entry through `fanatic-rational`
const BY_KIND = new Map(ROWS.map((row) => [row.kind, row]))

function mark({ resource, body }: { resource: string; body: number }): string {
	return `${MARK_PREFIX}:${resource}:${body}`
}

function depositSize({ state, body, resource }: { state: IssueParams["state"]; body: number; resource: string }): boolean {
	return (state.worlds.deposits.deposits[body] ?? []).some((id) => new RegExp(`^${resource}-\\d+$`).test(id))
}

function candidates({ state, issuer, row }: CandidateParams): number[] {
	const found: number[] = []
	state.galaxy.systemOwner.forEach((owner, system) => {
		if (owner !== issuer) return
		for (const body of BODIES.ofSystem({ state, system })) {
			if (!BODIES.isStar({ state, body }) && depositSize({ state, body, resource: row.resource }) && !state.actors.nomads.marked.includes(mark({ resource: row.resource, body }))) found.push(body)
		}
	})
	return found
}

function weightOf({ state, issuer, row }: CandidateParams): number {
	if (NOMAD_CONTRACT_SHARED.activeKind({ state, issuer, kind: row.kind })) return 0 // onboard_$RESEARCH$_research_contract_active
	if (!row.research && candidates({ state, issuer, row }).length === 0) return 0
	const government = state.governments[issuer]!
	let weight = BASE_WEIGHT
	for (const entry of row.factors) if (NOMAD_CONTRACT_SHARED.holdsEthic({ state, issuer, ids: entry.ids })) weight *= entry.factor
	for (const civic of row.civics) if (government.civics.includes(civic.id)) weight *= civic.factor
	if (!row.research && state.empireTypes[issuer]!.kind === "megacorp" && row.kind !== "onboard-food") weight *= 2 // 11260 / 11324 is_megacorp x2 for minerals and energy
	return weight
}

function rowOf({ contract }: Pick<ContractRef, "contract">): OnboardRow {
	return BY_KIND.get(contract.kind)!
}

function build(row: OnboardRow): KindModule {
	return {
		weight: ({ state, issuer }) => weightOf({ state, issuer, row }),
		issue: ({ state, issuer }) => issueRow({ state, issuer, row }),
		canOperate: () => true,
		accepted: () => undefined,
		progress: progressRow,
		aborted: () => false,
		cost: ISSUE_COST,
		days: ONBOARD_TIME,
		size: "small",
		issuerAborted: () => false,
	}
}

function issueRow({ state, issuer, row }: CandidateParams): boolean {
	if (row.research) {
		NOMAD_CONTRACT_SHARED.open({ state, issuer, kind: row.kind, system: state.galaxy.homes[issuer]!, resource: row.resource, days: ONBOARD_TIME, body: -1 })
		return true
	}
	const found = candidates({ state, issuer, row })
	if (found.length === 0) return false
	const body = STATE.rng({ state }).choice(found)
	NOMAD_CONTRACT_SHARED.open({ state, issuer, kind: row.kind, system: state.worlds.bodies.system[body]!, resource: row.resource, days: ONBOARD_TIME, body })
	return true
}

function addDeposit({ state, row, body }: { state: IssueParams["state"]; row: OnboardRow; body: number }): void {
	const rng = STATE.rng({ state })
	let roll = rng.random() * 100
	const sizes = row.resource === "food" ? FOOD_SIZES : ADD_SIZES
	let size = sizes[0]![0]
	for (const [candidate, weight] of sizes) {
		roll -= weight
		if (roll < 0) {
			size = candidate
			break
		}
	}
	const wanted = `${row.resource}-${size}`
	const id = DEPOSIT_IDS.has(wanted) ? wanted : [...DEPOSIT_IDS].filter((entry) => entry.startsWith(`${row.resource}-`)).sort((a, b) => Math.abs(Number(a.split("-")[1]) - size) - Math.abs(Number(b.split("-")[1]) - size))[0]!
	DEPOSITS.add({ deposits: state.worlds.deposits, body, id })
	state.actors.nomads.marked.push(mark({ resource: row.resource, body }))
}

function progressRow({ state, contract, arkship }: ProgressParams): void {
	const row = rowOf({ contract })
	const operator = arkship.empire
	const cost = row.research ? RESEARCH_COST : RESOURCE_COST
	contract.progress += EVENT_PROJECTS.costRate({ state, empire: operator, department: row.research ? row.resource as "physics" | "society" | "engineering" : PROJECT_DEPARTMENT, cost }) * DAYS_PER_MONTH
	if (contract.progress < 1) return
	const issuer = contract.issuer
	const body = contract.body
	NOMAD_CONTRACT_SHARED.pay({ state, contract, trade: TRADE, resource: row.resource, amount: AMOUNT, size: "small" })
	if (row.research) {
		NOMAD_CONTRACT_SHARED.monthlyIncome({ state, empire: issuer, resource: row.resource, ...RESEARCH_REWARD.issuer })
		NOMAD_CONTRACT_SHARED.monthlyIncome({ state, empire: operator, resource: row.resource, ...RESEARCH_REWARD.operator })
	} else {
		NOMAD_CONTRACT_SHARED.monthlyIncome({ state, empire: operator, resource: row.resource, ...MATERIAL_REWARD })
		if (body >= 0) addDeposit({ state, row, body })
	}
}

export const NOMAD_ONBOARD: Record<string, KindModule> = Object.fromEntries(ROWS.map((row) => [row.kind, build(row)]))
