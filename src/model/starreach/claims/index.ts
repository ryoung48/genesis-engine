import { MODIFIERS } from "@/model/starreach/modifiers"
import { GRAPH } from "@/model/shared/graph"
import type {
	Claim,
	ClaimParams,
	ClaimResult,
	EmpireRef,
	OffensiveWarRule,
	PairParams,
	RivalRule,
	SetOffensiveRuleParams,
	SetRivalRuleParams,
	SystemRef,
} from "@/model/starreach/claims/types"
import type { GameState } from "@/model/starreach/state/types"
import { SHROUD_OBJECTIVES } from "@/model/starreach/shroud/objectives"
import { TABLES } from "@/model/starreach/tables"
import { PROJECTS } from "@/model/starreach/territory/projects"
import type { DomainRegistration, StepParams } from "@/model/starreach/tick/registry/types"

const CLAIM_COST_BASE = 50
const CLAIM_COST_COLONY = 25
const CLAIM_COST_DISTANCE = 25
const CLAIM_COST_MAX = 1000
const CLAIM_COST_MULT_OFFENSIVE_WAR = 1
const CLAIM_COST_RIVAL_DISCOUNT = TABLES.diplomacy().constants[0].claimCostRivalDiscount
const CHEAPEST_CLAIM = CLAIM_COST_BASE + CLAIM_COST_DISTANCE
const UNBOUNDED_HOPS = Number.MAX_SAFE_INTEGER

let offensiveRule: OffensiveWarRule = () => false
let rivalRule: RivalRule = () => false

function setOffensiveRule({ rule }: SetOffensiveRuleParams): void {
	offensiveRule = rule
}

function setRivalRule({ rule }: SetRivalRuleParams): void {
	rivalRule = rule
}

function current(state: GameState, claim: Claim): boolean {
	return state.galaxy.systemOwner[claim.system] === claim.owner
}

function held({ state, empire }: EmpireRef): Claim[] {
	return state.claims.filter((claim) => claim.claimant === empire && current(state, claim))
}

function against({ state, empire }: EmpireRef): Claim[] {
	return state.claims.filter((claim) => claim.owner === empire && current(state, claim))
}

function has({ state, empire, system }: SystemRef): boolean {
	return state.claims.some((claim) => claim.claimant === empire && claim.system === system && current(state, claim))
}

function jumps({ state, empire, system }: SystemRef): number {
	const { galaxy } = state
	const sources: number[] = []
	galaxy.systemOwner.forEach((owner, index) => {
		if (owner === empire) sources.push(index)
	})
	const { dist } = GRAPH.bfs({ graph: { adjOffset: galaxy.laneAdjOffset, adjList: galaxy.laneAdjList }, sources, maxHops: UNBOUNDED_HOPS })
	return dist[system]!
}

function cost({ state, empire, system }: SystemRef): number {
	const colonized = state.colonies.some((colony) => colony.system === system) ? 1 : 0
	const defender = state.galaxy.systemOwner[system]!
	const offensive = offensiveRule({ state, attacker: empire, defender }) ? 1 : 0
	const rival = rivalRule({ state, claimant: empire, owner: defender }) ? 1 : 0
	const base = CLAIM_COST_BASE + CLAIM_COST_COLONY * colonized + CLAIM_COST_DISTANCE * jumps({ state, empire, system })
	const factor = Math.max(0, 1 + (MODIFIERS.of({ state, scope: { kind: "empire", empire } })["claim-cost"] ?? 0))
	return Math.min(CLAIM_COST_MAX, base * factor * (1 + CLAIM_COST_MULT_OFFENSIVE_WAR * offensive) * (1 + CLAIM_COST_RIVAL_DISCOUNT * rival))
}

function validate({ state, command }: ClaimParams): ClaimResult {
	const { empire, system } = command
	if (state.stockpiles[empire] === undefined) return { accepted: false, reason: "invalid-empire" }
	if (!Number.isInteger(system) || system < 0 || system >= state.galaxy.systemCount) return { accepted: false, reason: "unknown-system" }
	const owner = state.galaxy.systemOwner[system]!
	if (owner === -1) return { accepted: false, reason: "system-unowned" }
	if (owner === empire) return { accepted: false, reason: "system-own" }
	if (has({ state, empire, system })) return { accepted: false, reason: "already-claimed" }
	if (!PROJECTS.affordable({ state, empire, cost: { resource: "influence", amount: cost({ state, empire, system }) } })) {
		return { accepted: false, reason: "unaffordable" }
	}
	return { accepted: true }
}

function apply({ state, command }: ClaimParams): void {
	const { empire, system } = command
	const amount = cost({ state, empire, system })
	PROJECTS.charge({ state, empire, cost: { resource: "influence", amount } })
	state.claims.push({ claimant: empire, system, owner: state.galaxy.systemOwner[system]!, day: state.day, cost: amount })
	SHROUD_OBJECTIVES.count({ state, empire: empire, objective: "claim-system", amount: 1 })
}

function clearBetween({ state, a, b }: PairParams): void {
	state.claims = state.claims.filter(
		(claim) => !((claim.claimant === a && claim.owner === b) || (claim.claimant === b && claim.owner === a)),
	)
}

function prune({ state }: StepParams): void {
	state.claims = state.claims.filter((claim) => current(state, claim))
}

const registration: DomainRegistration = {
	modifierSources: [],
	aiSteps: [],
	monthlySteps: [prune],
	generationSteps: [],
}

export const CLAIMS = {
	jumps,
	prune,
	CLAIM_COST_BASE,
	CLAIM_COST_COLONY,
	CLAIM_COST_DISTANCE,
	CLAIM_COST_MAX,
	CLAIM_COST_MULT_OFFENSIVE_WAR,
	CHEAPEST_CLAIM,
	registration,
	setOffensiveRule,
	setRivalRule,
	CLAIM_COST_RIVAL_DISCOUNT,
	held,
	against,
	has,
	cost,
	validate,
	apply,
	clearBetween,
}
