import { ACTOR_ROSTER } from "@/model/starreach/actors/roster"
import { SITUATION } from "@/model/starreach/situations"
import { STATE } from "@/model/starreach/state"
import { TABLES } from "@/model/starreach/tables"
import { VOIDWORM_FLEETS } from "@/model/starreach/voidworms/fleets"
import type { CreditParams, EmpireRef, KilledParams, StageEntryParams, StateRef } from "@/model/starreach/voidworms/plague/types"

const C = TABLES.voidworms().constants[0]
const POPS_PER_JOB = TABLES.economy().constants[0].popsPerJob
const TYPE = "situation-voidworm-plague"
const PURGE = "voidworm-plague-purge-infected-pops"
const CURE = "voidworm-plague-search-for-cure"
const FIRST_RANDOM_STAGE = 1
const PURGE_EVENT_SHARE = 1 / 3 // one of the three purge events (2420, 2425, 2430) grants progress, picked with equal weights (inline_scripts/grand_archive/voidworm_crisis_random_events.txt)
const CURE_EVENT_SHARE = 2 / 3 // two of the three cure events (2445 and 2450 -> 2455) grant progress, picked with equal weights (same file)
const NEST_FINISH_PROGRESS = 1000 // events/grand_archive_events.txt 628 (event 2051): the last nest dying adds 1000 to every plague situation
const EVENT_PROGRESS = 100 // events/grand_archive_events.txt 2253 (event 2420), 2510 (2445), 2610 (2455)
const SMALLEST_NAVAL = VOIDWORM_FLEETS.STAGES[0]!.navalSize

function active({ state, empire }: EmpireRef) {
	return state.situations.active.find((entry) => entry.type === TYPE && entry.empire === empire)
}

function regulars({ state }: StateRef): number[] {
	const found: number[] = []
	for (let empire = 0; empire < state.galaxy.homes.length; empire++) {
		if (ACTOR_ROSTER.kindOf({ state, empire }) === "regular" && !state.wars.eliminated.includes(empire)) found.push(empire)
	}
	return found
}

function start({ state }: StateRef): void {
	for (const empire of regulars({ state })) {
		if (active({ state, empire }) === undefined && !state.voidworms.immune.includes(empire)) SITUATION.start({ state, type: TYPE, empire, target: -1 })
	}
}

function credit({ state, empire, amount }: CreditParams): void {
	const situation = active({ state, empire })
	if (situation !== undefined) situation.progress += amount
}

function killed({ state, system, stage }: KilledParams): void {
	const navalSize = VOIDWORM_FLEETS.STAGES[stage]!.navalSize
	const amount = (C.killProgressPerShip * navalSize) / SMALLEST_NAVAL
	for (const empire of new Set(state.fleets.fleets.filter((fleet) => fleet.system === system && fleet.role === "military" && ACTOR_ROSTER.kindOf({ state, empire: fleet.empire }) === "regular").map((fleet) => fleet.empire))) {
		credit({ state, empire, amount })
	}
	state.voidworms.stats.shipsKilled += 1
}

function victims({ state }: StateRef): void {
	for (const victim of state.voidworms.victims) {
		const pops = victim.units / POPS_PER_JOB
		state.voidworms.stats.popsKilled += pops
		credit({ state, empire: victim.empire, amount: C.progressPerPopKilled * pops })
		const situation = active({ state, empire: victim.empire })
		const spawnDisabled = situation?.approach === PURGE
		if (spawnDisabled || state.voidworms.immune.includes(victim.empire) || VOIDWORM_FLEETS.units({ state }) >= VOIDWORM_FLEETS.crisisMaximumPopulation({ state })) continue
		const count = C.nymphSpawnCount * Math.max(1, Math.round(pops))
		VOIDWORM_FLEETS.spawn({ state, system: victim.system, stage: VOIDWORM_FLEETS.SMALL_STAGE, count, age: 0 })
		state.voidworms.stats.nymphsFromBombardment += count
	}
	state.voidworms.victims = []
}

function stageEvents({ state, situation }: StageEntryParams): void {
	const share = situation.approach === CURE ? CURE_EVENT_SHARE : situation.approach === PURGE ? PURGE_EVENT_SHARE : 0
	if (share > 0 && STATE.rng({ state }).random() < share) credit({ state, empire: situation.empire, amount: EVENT_PROGRESS })
}

function stages({ state }: StateRef): void {
	for (const situation of state.situations.active) {
		if (situation.type !== TYPE) continue
		const stage = SITUATION.stageOf({ row: SITUATION.row({ type: TYPE }), progress: situation.progress })
		const seen = state.voidworms.stagesSeen[situation.id] ?? 0
		for (let entered = Math.max(seen + 1, FIRST_RANDOM_STAGE); entered <= stage; entered++) stageEvents({ state, situation })
		state.voidworms.stagesSeen[situation.id] = Math.max(seen, stage)
	}
}

function completed({ state }: StateRef): void {
	for (const record of state.situations.records) {
		if (record.type !== TYPE || record.outcome !== "complete" || state.voidworms.immune.includes(record.empire)) continue
		state.voidworms.immune.push(record.empire)
		state.voidworms.stats.plaguesCompleted += 1
	}
}

function everyoneImmune({ state }: StateRef): boolean {
	return regulars({ state }).every((empire) => state.voidworms.immune.includes(empire))
}

function destroyAll({ state }: StateRef): void {
	for (const situation of state.situations.active) if (situation.type === TYPE) situation.ending = "destroy"
}

function finishAll({ state }: StateRef): void {
	for (const situation of state.situations.active) if (situation.type === TYPE) situation.progress += NEST_FINISH_PROGRESS
}

export const VOIDWORM_PLAGUE = { TYPE, regulars, start, killed, victims, stages, completed, everyoneImmune, destroyAll, finishAll }
