import { DISCOVERY } from "@/model/starreach/events/discovery"
import { EVENT_PROJECTS } from "@/model/starreach/events/projects"
import { EVENT_ROLLS } from "@/model/starreach/events/rolls"
import { EVENT_TEXT } from "@/model/starreach/events/text"
import type { Chain, ChainRef, StateRef } from "@/model/starreach/events/types"
import type {
	DaysParams,
	LeaderChainParams,
} from "@/model/starreach/events/work/types"
import { FLEETS } from "@/model/starreach/fleets"
import type { Fleet } from "@/model/starreach/fleets/types"
import { KNOWLEDGE } from "@/model/starreach/knowledge"
import { LEADERS } from "@/model/starreach/leaders"
import type { Leader } from "@/model/starreach/leaders/types"
import { MODIFIERS } from "@/model/starreach/modifiers"
import { TABLES } from "@/model/starreach/tables"
import type { ProjectShipRole } from "@/model/starreach/tables/types"

const RULES = TABLES.eventRules()
const CONSTANTS = RULES.constants[0]
const DAYS_BY_GAP = new Map(RULES.researchDays.map((row) => [row.id, row.days]))
const GAPS = RULES.researchDays.map((row) => row.id)
const GAP_MIN = Math.min(...GAPS)
const GAP_MAX = Math.max(...GAPS)
const NO_LEADER = -1
const PROJECT_ROLES = new Map(
	[...TABLES.projects().projects, ...TABLES.archaeology().projects].map(
		(row) => [row.id, row.shipRole] as const,
	),
)
const PROGRESS_EPSILON = 1e-9
const WORKING_PHASES: readonly string[] = ["researching", "digging"]

function researchDays({ level, scientist }: DaysParams): number {
	return DAYS_BY_GAP.get(
		Math.max(GAP_MIN, Math.min(GAP_MAX, scientist - level)),
	)!
}

function leaderOf({ state, chain }: ChainRef): Leader | undefined {
	return state.leaders[chain.empire]?.roster.find(
		(entry) => entry.id === chain.leader,
	)
}

function roleOf({ chain }: { chain: Chain }): ProjectShipRole {
	return chain.kind === "project"
		? (PROJECT_ROLES.get(chain.template) ?? "")
		: "survey"
}

function claimed({ state, chain }: ChainRef): Set<number> {
	return new Set(
		state.events.chains
			.filter(
				(other) =>
					other !== chain &&
					other.empire === chain.empire &&
					WORKING_PHASES.includes(other.phase),
			)
			.map((other) => other.ship),
	)
}

function sendShip({ state, chain }: ChainRef): boolean {
	const role = roleOf({ chain })
	if (role === "") return false
	const taken = claimed({ state, chain })
	let best: Fleet | undefined
	let bestDays = Number.POSITIVE_INFINITY
	for (const fleet of FLEETS.ofRole({ state, empire: chain.empire, role })) {
		if (
			taken.has(fleet.id) ||
			fleet.route.length ||
			fleet.jump.windup ||
			state.territory.projects.some((project) => project.ship === fleet.id)
		)
			continue
		if (
			role === "survey" &&
			(!KNOWLEDGE.scientist({ state, fleet }) ||
				(fleet.holding && fleet.system !== chain.system))
		)
			continue
		if (!FLEETS.plan({ state, fleet, stops: [chain.system] })) continue
		const days = FLEETS.etaDays({ state, fleet, to: chain.system })
		if (days >= 0 && days < bestDays) {
			best = fleet
			bestDays = days
		}
	}
	if (best === undefined) return false
	if (role === "survey")
		chain.leader = KNOWLEDGE.scientist({ state, fleet: best })!.id
	chain.ship = best.id
	chain.phase = chain.kind === "archaeology" ? "digging" : "researching"
	chain.timer =
		chain.kind === "archaeology" ? chain.timer || CONSTANTS.digDays : 0
	FLEETS.order({ state, fleet: best, stops: [chain.system] })
	return true
}

function shipArrived({ state, chain }: ChainRef): boolean {
	const fleet = FLEETS.find({ state, id: chain.ship })
	if (fleet === undefined) {
		chain.ship = NO_LEADER
		chain.phase = "found"
		return false
	}
	return FLEETS.arrived({ fleet, system: chain.system })
}

function assign({ state }: StateRef): void {
	const found = state.events.chains.filter((chain) => chain.phase === "found")
	for (const chain of found.sort(
		(a, b) =>
			Number(a.kind === "archaeology") - Number(b.kind === "archaeology") ||
			a.id - b.id,
	)) {
		if (roleOf({ chain }) === "") chain.phase = "researching"
		else sendShip({ state, chain })
	}
}

function present({ state, chain }: ChainRef): void {
	chain.lines.push(...EVENT_TEXT.presentation({ state, chain }))
	chain.leader = NO_LEADER
	chain.ship = NO_LEADER
	chain.phase = "awaiting"
	chain.timer = 0
}

function anomalyRate({ state, chain, leader }: LeaderChainParams): number {
	const ship =
		leader.assignment.kind === "fleet"
			? FLEETS.find({ state, id: leader.assignment.id })
			: undefined
	const mods =
		ship === undefined
			? MODIFIERS.of({ state, scope: { kind: "empire", empire: chain.empire } })
			: FLEETS.modifiersOf({ state, fleet: ship })
	const speed = Math.max(0, 1 + (mods["anomaly-research-speed"] ?? 0))
	return speed / researchDays({ level: chain.level, scientist: leader.level })
}

function research({ state, chain, leader }: LeaderChainParams): void {
	chain.progress += anomalyRate({ state, chain, leader })
	if (chain.progress < 1 - PROGRESS_EPSILON) return
	LEADERS.award({
		state,
		empire: chain.empire,
		leader,
		amount: CONSTANTS.successExperience,
	})
	DISCOVERY.work({ state, chain }).xp += CONSTANTS.successExperience
	DISCOVERY.finish({ state, chain })
}

function excavation({ state, chain }: ChainRef) {
	const fleet = FLEETS.find({ state, id: chain.ship })
	const mods = fleet ? FLEETS.modifiersOf({ state, fleet }) : {}
	return {
		speed: Math.max(0, 1 + (mods["excavation-speed"] ?? 0)),
		skill: mods["excavation-skill"] ?? 0,
	}
}

function clueGain(total: number): number {
	if (total >= CONSTANTS.clueTwoScore) return 2
	return total >= CONSTANTS.clueOneScore ? 1 : 0
}

function dig({ state, chain, leader }: LeaderChainParams): void {
	const { skill, speed } = excavation({ state, chain })
	chain.timer -= speed
	if (chain.timer > PROGRESS_EPSILON) return
	const roll = EVENT_ROLLS.dice({
		state,
		key: `dig:${chain.id}:${state.day}`,
		min: CONSTANTS.diceMin,
		max: CONSTANTS.diceMax,
	})
	const total =
		roll + leader.level + skill + chain.clues - chain.difficulties[chain.step]!
	const gain = clueGain(total)
	const amount =
		total >= CONSTANTS.digScore
			? CONSTANTS.stageExperience
			: [10, 25, 40][gain]!
	LEADERS.award({ state, empire: chain.empire, leader, amount })
	DISCOVERY.work({ state, chain }).xp += amount
	if (total >= CONSTANTS.digScore) return DISCOVERY.finish({ state, chain })
	chain.clues += gain
	chain.timer = CONSTANTS.digDays
}

function insightGain(total: number): number {
	if (total >= CONSTANTS.insightTwoScore) return CONSTANTS.insightTwoReward
	return total >= CONSTANTS.insightOneScore ? CONSTANTS.insightOneReward : 0
}

function contact({ state, chain }: ChainRef): void {
	const bonus =
		MODIFIERS.of({ state, scope: { kind: "empire", empire: chain.empire } })[
			"first-contact-speed"
		] ?? 0
	chain.timer -= 1 + bonus
	if (chain.timer > 0) return
	const roll = EVENT_ROLLS.dice({
		state,
		key: `contact:${chain.id}:${state.day}`,
		min: CONSTANTS.contactDiceMin,
		max: CONSTANTS.contactDiceMax,
	})
	const total = roll + chain.clues - chain.difficulties[chain.progress]!
	if (total >= CONSTANTS.contactScore) {
		chain.progress += 1
		chain.clues = 0
		if (chain.progress >= chain.difficulties.length) present({ state, chain })
		else chain.timer = CONSTANTS.contactDays
		return
	}
	chain.clues += insightGain(total)
	chain.timer = CONSTANTS.contactDays
}

function project({ state, chain }: ChainRef): void {
	if (roleOf({ chain }) !== "" && !shipArrived({ state, chain })) return
	chain.progress += EVENT_PROJECTS.rate({ state, chain })
	if (chain.progress < 1 - PROGRESS_EPSILON) return
	const leader = leaderOf({ state, chain })
	if (leader !== undefined)
		LEADERS.award({
			state,
			empire: chain.empire,
			leader,
			amount: EVENT_PROJECTS.EXPERIENCE,
		})
	present({ state, chain })
}

function release({ chain }: ChainRef): void {
	chain.leader = NO_LEADER
	chain.ship = NO_LEADER
	chain.phase = "found"
}

function step({ state, chain }: ChainRef): void {
	if (chain.phase === "contact") return contact({ state, chain })
	if (!WORKING_PHASES.includes(chain.phase)) return
	if (roleOf({ chain }) === "survey") {
		const fleet = FLEETS.find({ state, id: chain.ship })
		if (
			!fleet ||
			KNOWLEDGE.scientist({ state, fleet })?.id !== chain.leader ||
			(fleet.route.at(-1)?.system ?? fleet.system) !== chain.system
		)
			return release({ state, chain })
		if (!FLEETS.arrived({ fleet, system: chain.system })) return
	}
	if (chain.kind === "project") return project({ state, chain })
	const leader = leaderOf({ state, chain })
	if (leader === undefined) return release({ state, chain })
	const job = DISCOVERY.work({ state, chain })
	job.days++
	job.chapterDays++
	if (chain.phase === "researching") research({ state, chain, leader })
	else dig({ state, chain, leader })
}

function day({ state }: StateRef): void {
	assign({ state })
	for (const chain of [...state.events.chains]) step({ state, chain })
}

export const EVENT_WORK = { researchDays, anomalyRate, excavation, day }
