import type { Candidate, PickRef } from "@/model/starreach/ai/war/goals/types"
import { CONDITIONS } from "@/model/starreach/conditions"
import { OFFERS } from "@/model/starreach/research/offers"
import { STATE } from "@/model/starreach/state"
import type { WarGoalKind } from "@/model/starreach/tables/types"
import { CASUS_BELLI } from "@/model/starreach/war/casus-belli"
import { WAR_GOALS } from "@/model/starreach/war/goals"

const IMPERIAL: WarGoalKind[] = ["seize-council-seat", "imperial-rebuke", "bring-into-the-fold", "bring-into-the-fold-corporate"]

function pick({ state, empire, target, fallback }: PickRef): WarGoalKind {
	const open = IMPERIAL.filter((goal) => CASUS_BELLI.validate({ state, attacker: empire, defender: target, goal }) === null)
	if (open.length === 0) return fallback
	const context = OFFERS.context({ state, empire })
	const candidates: Candidate[] = [fallback, ...open].map((goal) => ({ goal, weight: CONDITIONS.weight({ weight: WAR_GOALS.row({ goal }).weight, context }) })).filter((entry) => entry.weight > 0)
	const total = candidates.reduce((sum, entry) => sum + entry.weight, 0)
	if (total <= 0) return fallback
	let roll = STATE.rng({ state }).random() * total
	for (const entry of candidates) {
		roll -= entry.weight
		if (roll < 0) return entry.goal
	}
	return fallback
}

export const AI_WAR_GOALS = { pick }
