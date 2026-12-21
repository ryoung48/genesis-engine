import { ACTOR_ROSTER } from "@/model/starreach/actors/roster"
import { BOMBARDMENT } from "@/model/starreach/armies/bombardment"
import { GRAPH } from "@/model/shared/graph"
import { COLONY } from "@/model/starreach/colonies"
import type { Colony } from "@/model/starreach/colonies/types"
import { EMPIRE_TYPES } from "@/model/starreach/empire-types"
import type { ModifierQuery, ModifierSet } from "@/model/starreach/modifiers/types"
import { BREAKAWAY } from "@/model/starreach/revolts/breakaway"
import { UPRISING } from "@/model/starreach/revolts/uprising"
import { REVOLT_PROGRESS } from "@/model/starreach/revolts/progress"
import { SITUATION } from "@/model/starreach/situations"
import type {
	AdvanceParams,
	ApproachCost,
	ApproachCostParams,
	BeginParams,
	ColonyEntryRef,
	ColonyRef,
	EmpireRef,
	FinishParams,
	ProgressKick,
	Revolt,
	RevoltParams,
	RebelShareParams,
	RevoltResult,
	StateRef,
} from "@/model/starreach/revolts/types"
import { STATE } from "@/model/starreach/state"
import { TABLES } from "@/model/starreach/tables"
import type { RevoltApproachRow } from "@/model/starreach/tables/types"
import { OCCUPATION } from "@/model/starreach/territory/occupation"
import type { DomainRegistration } from "@/model/starreach/tick/registry/types"

const TABLE = TABLES.unrest()
const C = TABLE.constants[0]
const APPROACHES = new Map<string, RevoltApproachRow>(TABLE.approaches.map((row) => [row.id, row]))
const POPS_PER_JOB = TABLES.economy().constants[0].popsPerJob
const ROW = SITUATION.row({ type: "situation-planetary-revolt" })
const JOINERS_STAGE_START = SITUATION.stageStart({ row: ROW, stage: SITUATION.firstEnterStage({ row: ROW, event: "unrest.4000" }) })
const BREAKAWAY_EVENT = "unrest.4200"

function approachRow({ approach }: Pick<Revolt, "approach">): RevoltApproachRow {
	return APPROACHES.get(approach)!
}

function revoltOf({ state, colony }: ColonyRef): Revolt | undefined {
	return state.revolts.active.find((revolt) => revolt.colony === colony)
}

function init({ state }: StateRef): void {
	state.revolts.holdings = state.colonies.map((colony) => ({ owner: colony.empire, since: 0 }))
}

function syncHoldings({ state }: StateRef): void {
	const { holdings } = state.revolts
	for (const colony of state.colonies) {
		const held = holdings[colony.id]
		if (held === undefined) holdings[colony.id] = { owner: colony.empire, since: state.day }
		else if (held.owner !== colony.empire) {
			held.owner = colony.empire
			held.since = state.day
		}
	}
}

function capitalSystem({ state, empire }: EmpireRef): number {
	return state.colonies.find((colony) => colony.empire === empire)?.system ?? -1
}

function onCooldown({ state, colony }: ColonyRef): boolean {
	return state.revolts.cooldowns.some((entry) => entry.colony === colony && entry.until > state.day)
}

function sovereign({ state, colony }: ColonyEntryRef): boolean {
	return colony.occupier === COLONY.NO_OCCUPIER && OCCUPATION.of({ state, system: colony.system }) === undefined && BOMBARDMENT.status({ state, colony: colony.id }) === undefined
}

function kickable({ state, colony }: ColonyEntryRef): boolean {
	if (!sovereign({ state, colony }) || onCooldown({ state, colony: colony.id })) return false
	return capitalSystem({ state, empire: colony.empire }) !== colony.system
}

function foreignPops({ state, colony }: ColonyEntryRef): boolean {
	return colony.groups.some((group) => group.speciesId !== colony.empire && group.count > 0 && state.species[group.speciesId]?.archetype !== "robot")
}

function empireBlocked({ state, empire }: EmpireRef): boolean {
	if (state.revolts.active.some((revolt) => revolt.empire === empire)) return true
	return state.revolts.records.some((record) => record.empire === empire && record.outcome === "breakaway" && state.day - record.end < C.successCooldownDays)
}

function eligible({ state, colony }: ColonyEntryRef): boolean {
	if (ACTOR_ROSTER.isActor({ state, empire: colony.empire }) || empireBlocked({ state, empire: colony.empire }) || !kickable({ state, colony })) return false
	if (COLONY.totalPops({ groups: colony.groups }) < C.minPops || colony.stability.value >= C.startStability) return false
	if (state.day - state.revolts.holdings[colony.id]!.since < C.ownerChangeDays) return false
	if (EMPIRE_TYPES.gestalt({ empireType: state.empireTypes[colony.empire]! }) && !foreignPops({ state, colony })) return false
	return REVOLT_PROGRESS.estimate({ state, colony }) > 0
}

function begin({ state, colony }: BeginParams): Revolt {
	const entry = state.colonies[colony]!
	const revolt: Revolt = { colony, empire: entry.empire, progress: ROW.initialProgress, approach: "do-nothing", start: state.day, peak: ROW.initialProgress, flagged: false, joiners: [] }
	state.revolts.active.push(revolt)
	return revolt
}

function addProgress({ state, colony, amount }: ProgressKick): boolean {
	const entry = state.colonies[colony]
	if (entry === undefined) return false
	let revolt = revoltOf({ state, colony })
	if (revolt === undefined) {
		if (!kickable({ state, colony: entry }) || state.revolts.active.some((other) => other.empire === entry.empire)) return false
		revolt = begin({ state, colony })
	}
	revolt.progress += amount
	revolt.peak = Math.max(revolt.peak, revolt.progress)
	return true
}

function rebelShare({ colony, species }: RebelShareParams): number {
	const total = COLONY.totalPops({ groups: colony.groups })
	const rebels = colony.groups.filter((group) => group.speciesId === species).reduce((sum, group) => sum + group.count, 0)
	return total > 0 ? rebels / total : 0
}

function flagJoiners({ state, revolt }: AdvanceParams): void {
	const colony = state.colonies[revolt.colony]!
	const capital = capitalSystem({ state, empire: colony.empire })
	const species = BREAKAWAY.majoritySpecies({ state, colonies: [colony] })
	const graph = { adjOffset: state.galaxy.laneAdjOffset, adjList: state.galaxy.laneAdjList }
	const { dist } = GRAPH.bfs({ graph, sources: [colony.system], maxHops: C.joinMaxJumps })
	revolt.flagged = true
	revolt.joiners = state.colonies
		.filter((other) => other.empire === colony.empire && other.system !== colony.system && other.system !== capital)
		.filter((other) => sovereign({ state, colony: other }) && other.stability.value < C.joinStability)
		.filter((other) => dist[other.system]! >= 0 && rebelShare({ colony: other, species }) >= C.joinSpeciesShare)
		.map((other) => other.id)
}

function joiners({ state, revolt }: AdvanceParams): number[] {
	const colony = state.colonies[revolt.colony]!
	const systems = new Set<number>([colony.system])
	for (const id of revolt.joiners) {
		const other = state.colonies[id]!
		if (other.empire === colony.empire && sovereign({ state, colony: other }) && other.stability.value < C.joinStability) systems.add(other.system)
	}
	return [...systems].sort((a, b) => a - b)
}

function finish({ state, revolt, outcome, newEmpire }: FinishParams): void {
	state.revolts.active = state.revolts.active.filter((entry) => entry !== revolt)
	state.revolts.records.push({ colony: revolt.colony, empire: revolt.empire, start: revolt.start, end: state.day, peak: revolt.peak, outcome, newEmpire })
	if (outcome !== "aborted") state.revolts.cooldowns.push({ colony: revolt.colony, until: state.day + C.cooldownDays })
}

function approachCost({ state, empire, approach }: ApproachCostParams): ApproachCost | null {
	const row = APPROACHES.get(approach)!
	const gestalt = EMPIRE_TYPES.gestalt({ empireType: state.empireTypes[empire]! })
	if (row.upkeepConsumerGoods > 0 && !gestalt) return { resource: "consumer-goods", amount: row.upkeepConsumerGoods }
	const unity = row.upkeepUnity + (gestalt ? row.upkeepConsumerGoods : 0)
	return unity > 0 ? { resource: "unity", amount: unity } : null
}

function affordable({ state, empire, approach }: ApproachCostParams): boolean {
	const cost = approachCost({ state, empire, approach })
	return cost === null || state.stockpiles[empire]!.resources[cost.resource] >= cost.amount
}

function soldierJobs(colony: Colony): number {
	return colony.report.filled.soldier / POPS_PER_JOB
}

function chargeApproaches({ state }: StateRef): void {
	for (const stock of state.stockpiles) stock.unrestTradeUpkeep = 0
	for (const revolt of state.revolts.active) {
		const cost = approachCost({ state, empire: revolt.empire, approach: revolt.approach })
		const stock = state.stockpiles[revolt.empire]!
		if (cost !== null && !affordable({ state, empire: revolt.empire, approach: revolt.approach })) revolt.approach = "do-nothing"
		else if (cost !== null) stock.resources[cost.resource] -= cost.amount
		stock.unrestTradeUpkeep += approachRow(revolt).soldierTradeUpkeep * soldierJobs(state.colonies[revolt.colony]!)
	}
}

function breakaway({ state, revolt }: AdvanceParams): void {
	const systems = joiners({ state, revolt })
	const founder = BREAKAWAY.majoritySpecies({ state, colonies: state.colonies.filter((entry) => systems.includes(entry.system)) })
	const newEmpire = UPRISING.rise({ state, from: revolt.empire, systems, founder, rule: "split" })
	finish({ state, revolt, outcome: "breakaway", newEmpire })
}

function advance({ state, revolt }: AdvanceParams): void {
	const colony = state.colonies[revolt.colony]!
	if (colony.empire !== revolt.empire || colony.occupier !== COLONY.NO_OCCUPIER) {
		SITUATION.run({ state, ops: ROW.onAbort, empire: revolt.empire, scale: 1, handlers: SITUATION.handlers({}) })
		finish({ state, revolt, outcome: "aborted", newEmpire: -1 })
		return
	}
	const result = SITUATION.advance({ row: ROW, record: revolt, delta: REVOLT_PROGRESS.monthly({ state, colony }) })
	if (!revolt.flagged && revolt.progress >= JOINERS_STAGE_START) flagJoiners({ state, revolt })
	if (result === "complete") SITUATION.run({ state, ops: ROW.onComplete, empire: revolt.empire, scale: 1, handlers: SITUATION.handlers({ events: { [BREAKAWAY_EVENT]: () => breakaway({ state, revolt }) } }) })
	else if (result === "fail") SITUATION.run({ state, ops: ROW.onFail, empire: revolt.empire, scale: 1, handlers: SITUATION.handlers({ destroy: () => finish({ state, revolt, outcome: "failed", newEmpire: -1 }) }) })
}

function schedule({ state }: StateRef): void {
	const rng = STATE.rng({ state })
	for (const colony of state.colonies) {
		const elapsed = state.day - state.revolts.holdings[colony.id]!.since
		if (elapsed <= 0 || elapsed % C.pulseDays !== 0 || !eligible({ state, colony })) continue
		if (state.revolts.pending.some((entry) => entry.colony === colony.id)) continue
		const due = state.day + C.confirmDays + rng.randint(0, C.confirmSpreadDays)
		state.revolts.pending.push({ colony: colony.id, empire: colony.empire, due })
	}
}

function startDue({ state }: StateRef): void {
	const due = state.revolts.pending.filter((entry) => entry.due <= state.day)
	if (due.length === 0) return
	const flagged = [...state.revolts.pending]
	state.revolts.pending = state.revolts.pending.filter((entry) => entry.due > state.day)
	for (const empire of [...new Set(due.map((entry) => entry.empire))].sort((a, b) => a - b)) {
		let best: Colony | undefined
		for (const entry of flagged.filter((item) => item.empire === empire)) {
			const colony = state.colonies[entry.colony]!
			if (colony.empire !== empire || !eligible({ state, colony })) continue
			if (best === undefined || COLONY.totalPops({ groups: colony.groups }) > COLONY.totalPops({ groups: best.groups })) best = colony
		}
		if (best !== undefined) begin({ state, colony: best.id })
	}
}

function month({ state }: StateRef): void {
	syncHoldings({ state })
	state.revolts.cooldowns = state.revolts.cooldowns.filter((entry) => entry.until > state.day)
	chargeApproaches({ state })
	for (const revolt of [...state.revolts.active]) advance({ state, revolt })
	schedule({ state })
	startDue({ state })
}

function validate({ state, command }: RevoltParams): RevoltResult {
	const revolt = revoltOf({ state, colony: command.colony })
	if (revolt === undefined) return { accepted: false, reason: "no-revolt" }
	if (revolt.empire !== command.empire) return { accepted: false, reason: "not-owner" }
	if (revolt.approach === command.approach) return { accepted: false, reason: "already-approach" }
	if (!affordable({ state, empire: command.empire, approach: command.approach })) return { accepted: false, reason: "unaffordable-approach" }
	return { accepted: true }
}

function apply({ state, command }: RevoltParams): void {
	revoltOf({ state, colony: command.colony })!.approach = command.approach
}

function modifierSource({ state, scope }: ModifierQuery): ModifierSet {
	if (scope.kind !== "colony") return {}
	const revolt = revoltOf({ state, colony: scope.colony })
	if (revolt === undefined) return {}
	const row = approachRow(revolt)
	const colony = state.colonies[scope.colony]!
	return { stability: REVOLT_PROGRESS.stageStability({ progress: revolt.progress }) + row.soldierStability * soldierJobs(colony), "amenities-flat": row.amenities }
}

const registration: DomainRegistration = {
	modifierSources: [{ label: "Unrest", source: modifierSource }],
	aiSteps: [],
	monthlySteps: [month],
	generationSteps: [init],
}

export const REVOLTS = { registration, validate, apply, month, init, addProgress, revoltOf, onCooldown, eligible, approachCost, affordable, modifierSource }
