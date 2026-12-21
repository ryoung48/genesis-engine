import { LEADER_GATES } from "@/model/starreach/leaders/gates"
import type { DrawParams, GainParams, NegativeLeaderParams, RollParams, TierSumParams, YearlyParams } from "@/model/starreach/leaders/negatives/types"
import { PROGRESSION } from "@/model/starreach/leaders/progression"
import { MODIFIERS } from "@/model/starreach/modifiers"
import { TABLES } from "@/model/starreach/tables"

const CONSTANTS = TABLES.leaderClasses().constants[0]
const PERCENT = 100
const NEGATIVE_ROWS = TABLES.leaderTraits().traits.filter((row) => row.tier === "negative")
const NEGATIVE_RANK = new Map(NEGATIVE_ROWS.map((row) => [row.id, row.rank]))

function roll({ rng }: RollParams): number {
	const options = CONSTANTS.negativePendingWeights.map((weight, count) => ({ v: count, w: weight }))
	return rng.weightedChoice(options) ?? 0
}

function heldTiers({ traits }: TierSumParams): number {
	return traits.reduce((sum, id) => sum + (NEGATIVE_RANK.get(id) ?? 0), 0)
}

function pending({ state, empire, leader }: NegativeLeaderParams): number {
	return leader.pendingNegative + (MODIFIERS.of({ state, scope: { kind: "empire", empire } })["leader-negative-traits"] ?? 0)
}

function eligibility({ state, empire, leader }: NegativeLeaderParams): number {
	const lifespan = CONSTANTS.leaderLifespanDeathChanceAge + PROGRESSION.lifespanBonus({ state, empire, leader })
	const aged = Math.floor((PROGRESSION.age({ state, leader }) / lifespan) * CONSTANTS.negativeAgeScale)
	const raw = aged + leader.level + pending({ state, empire, leader }) - CONSTANTS.negativeEligibilityOffset
	return (raw / CONSTANTS.negativeTierScale - heldTiers({ traits: leader.traits })) * CONSTANTS.negativeTierScale
}

function chance({ state, empire, leader }: NegativeLeaderParams): number {
	const percent = CONSTANTS.negativeChanceBase * eligibility({ state, empire, leader })
	return Math.min(CONSTANTS.negativeChanceMax, Math.max(0, percent)) / PERCENT
}

function draw({ scope, rng }: DrawParams): string | undefined {
	const rows = NEGATIVE_ROWS.filter((row) => PROGRESSION.allowed({ scope, row }))
	return PROGRESSION.pick({ scope, rows, rng, count: 1 })[0]
}

function gain({ state, empire, leader, rng }: GainParams): boolean {
	const trait = draw({ scope: LEADER_GATES.scope({ state, empire, subject: leader, pool: false }), rng })
	if (trait === undefined) return false
	PROGRESSION.adopt({ leader, trait })
	leader.pendingNegative = Math.max(0, leader.pendingNegative - 1)
	return true
}

function yearly({ state, empire, rng }: YearlyParams): void {
	for (const leader of state.leaders[empire]!.roster) {
		if (pending({ state, empire, leader }) <= 0) continue
		if (rng.random() < chance({ state, empire, leader })) gain({ state, empire, leader, rng })
	}
}

export const NEGATIVES = { roll, pending, eligibility, chance, gain, yearly, heldTiers }
