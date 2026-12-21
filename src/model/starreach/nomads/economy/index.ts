import { ACTOR_ROSTER } from "@/model/starreach/actors/roster"
import type { EconomyRef, EconomySituationRef, EconomyStateRef, StageSplit } from "@/model/starreach/nomads/economy/types"
import { NOMAD_RESERVES } from "@/model/starreach/nomads/reserves"
import { SITUATION } from "@/model/starreach/situations"

const TYPE = "situation-nomad-economy"
const STRINGENT = "situation-nomad-economy-stringent-budget"
const SMOOTH = "situation-nomad-economy-smooth-spending"
const FULL = "situation-nomad-economy-full-spending"
const STAGE_WEIGHTS = [5, 20, 50, 25] // common/situations/14_nomads_situations.txt:984-1067 section_weight critical, struggle, stable, thriving
const SHARED_STABLE_FACTOR = 1.5 // :1046-1052 stable weight x1.5 with civic_shared_burden or a worker cooperative
const SHARED_CIVICS = ["shared-burden", "worker-coop"] // civic_shared_burden, is_worker_coop_empire (civic_worker_coop)
const CRISIS_STAGES = 2 // nomad_in_reserve_crisis: critical and struggle (scripted_triggers/09_scripted_triggers_nomads.txt:1475-1480)
const AI_CRISIS_WEIGHT = 50 // :1088-1096 stringent budget add 50 in a reserve crisis
const AI_SMOOTH_WEIGHT = 10 // :1112-1114 smooth spending base 10
const AI_FULL_WEIGHT = 50 // :1139-1147 full spending add 50 from @ai_nomad_full_spending_reserve_percent
const AI_FULL_PERCENT = 90 // :2 @ai_nomad_full_spending_reserve_percent
const PERCENT = 100

function weights({ state, empire }: EconomyRef): number[] {
	const stable = state.governments[empire]!.civics.some((civic) => SHARED_CIVICS.includes(civic)) ? STAGE_WEIGHTS[2]! * SHARED_STABLE_FACTOR : STAGE_WEIGHTS[2]!
	return [STAGE_WEIGHTS[0]!, STAGE_WEIGHTS[1]!, stable, STAGE_WEIGHTS[3]!]
}

function split({ state, empire }: EconomyRef): StageSplit {
	const live = weights({ state, empire })
	const total = live.reduce((sum, value) => sum + value, 0)
	const share = Math.min(1, NOMAD_RESERVES.share({ state, empire }))
	let before = 0
	for (let stage = 0; stage < live.length; stage++) {
		const high = before + live[stage]! / total
		if (share < high || stage === live.length - 1) return { stage, low: before, high }
		before = high
	}
	return { stage: live.length - 1, low: before, high: 1 }
}

function progressOf({ state, empire }: EconomyRef): number {
	const row = SITUATION.row({ type: TYPE })
	const { stage, low, high } = split({ state, empire })
	const start = stage === 0 ? 0 : row.stages[stage - 1]!.end
	const fraction = high === low ? 1 : (Math.min(1, NOMAD_RESERVES.share({ state, empire })) - low) / (high - low)
	return start + fraction * (row.stages[stage]!.end - start)
}

function approachFor({ state, empire }: EconomyRef): string {
	const crisis = split({ state, empire }).stage < CRISIS_STAGES
	const percent = NOMAD_RESERVES.share({ state, empire }) * PERCENT
	const scores = [
		{ id: STRINGENT, weight: crisis ? AI_CRISIS_WEIGHT : 0 },
		{ id: SMOOTH, weight: AI_SMOOTH_WEIGHT },
		{ id: FULL, weight: !crisis && percent >= AI_FULL_PERCENT ? AI_FULL_WEIGHT : 0 },
	]
	return scores.reduce((top, entry) => (entry.weight > top.weight ? entry : top)).id
}

function situationOf({ state, empire }: EconomyRef) {
	return state.situations.active.find((entry) => entry.type === TYPE && entry.empire === empire)
}

function sync({ state, situation }: EconomySituationRef): void {
	situation.progress = progressOf({ state, empire: situation.empire })
	situation.peak = Math.max(situation.peak, situation.progress)
	if (ACTOR_ROSTER.runsAi({ state, empire: situation.empire })) situation.approach = approachFor({ state, empire: situation.empire })
}

function month({ state }: EconomyStateRef): void {
	for (const empire of new Set(state.actors.nomads.arkships.map((arkship) => arkship.empire))) {
		if (!state.governments[empire]!.nomadic) continue
		const situation = situationOf({ state, empire }) ?? SITUATION.start({ state, type: TYPE, empire, target: -1 })
		sync({ state, situation })
	}
}

export const NOMAD_ECONOMY = { month, split, situationOf }
